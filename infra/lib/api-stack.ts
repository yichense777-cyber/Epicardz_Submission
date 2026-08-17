import * as cdk from "aws-cdk-lib";
import * as apigwv2 from "aws-cdk-lib/aws-apigatewayv2";
import * as authorizers from "aws-cdk-lib/aws-apigatewayv2-authorizers";
import * as integrations from "aws-cdk-lib/aws-apigatewayv2-integrations";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as iam from "aws-cdk-lib/aws-iam";
import * as lambdaNode from "aws-cdk-lib/aws-lambda-nodejs";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as s3 from "aws-cdk-lib/aws-s3";
import { Construct } from "constructs";
import * as path from "path";

export interface ApiStackProps extends cdk.StackProps {
  buyerSubmissionsTable: dynamodb.Table;
  sellerSubmissionsTable: dynamodb.Table;
  fanaticsSubmissionsTable: dynamodb.Table;
  filesBucket: s3.Bucket;
  userPool: cognito.UserPool;
  userPoolClient: cognito.UserPoolClient;
}

/**
 * A single Lambda function runs the whole Express/tRPC app (see
 * backend/server/lambda.ts, wired up for real in Phase 2 via
 * serverless-http). This keeps almost all of the existing route/validation
 * code unchanged rather than splitting every tRPC procedure into its own
 * function.
 *
 * Routing split:
 *  - /api/form/*, /api/fanatics/*  -> public, no auth (form submissions)
 *  - /api/admin/*                  -> requires a valid Cognito JWT
 *
 * Both route groups hit the SAME Lambda; the auth requirement is enforced
 * by API Gateway before the request ever reaches your code, and again
 * inside the Lambda for defense in depth once Phase 3 adds the
 * `adminProcedure` middleware.
 */
export class ApiStack extends cdk.Stack {
  public readonly api: apigwv2.HttpApi;
  public readonly apiFn: lambdaNode.NodejsFunction;

  constructor(scope: Construct, id: string, props: ApiStackProps) {
    super(scope, id, props);

    this.apiFn = new lambdaNode.NodejsFunction(this, "ApiFunction", {
      functionName: "epicardz-api",
      entry: path.join(__dirname, "..", "..", "backend", "server", "lambda.ts"),
      handler: "handler",
      runtime: lambda.Runtime.NODEJS_22_X,
      memorySize: 512,
      timeout: cdk.Duration.seconds(30),
      bundling: {
        minify: true,
        sourceMap: true,
      },
      environment: {
        BUYER_SUBMISSIONS_TABLE: props.buyerSubmissionsTable.tableName,
        SELLER_SUBMISSIONS_TABLE: props.sellerSubmissionsTable.tableName,
        FANATICS_SUBMISSIONS_TABLE: props.fanaticsSubmissionsTable.tableName,
        FILES_BUCKET: props.filesBucket.bucketName,
        COGNITO_USER_POOL_ID: props.userPool.userPoolId,
        COGNITO_CLIENT_ID: props.userPoolClient.userPoolClientId,
        // SES_FROM_ADDRESS and ADMIN_EMAIL are plain (non-secret) env vars -
        // email goes through SES via the IAM grant below, no SMTP
        // credentials to manage. Set post-deploy once the SES identity is
        // verified; see the migration plan §4.6/§8.
      },
    });

    // Least-privilege grants - only what this function actually needs.
    props.buyerSubmissionsTable.grantReadWriteData(this.apiFn);
    props.sellerSubmissionsTable.grantReadWriteData(this.apiFn);
    props.fanaticsSubmissionsTable.grantReadWriteData(this.apiFn);
    props.filesBucket.grantReadWrite(this.apiFn);
    this.apiFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ["ses:SendEmail", "ses:SendRawEmail"],
        resources: ["*"],
      })
    );

    const authorizer = new authorizers.HttpUserPoolAuthorizer(
      "AdminAuthorizer",
      props.userPool,
      { userPoolClients: [props.userPoolClient] }
    );

    this.api = new apigwv2.HttpApi(this, "EpicardzHttpApi", {
      apiName: "epicardz-api",
      corsPreflight: {
        allowOrigins: ["*"], // tighten to the real domain once known
        allowMethods: [apigwv2.CorsHttpMethod.ANY],
        allowHeaders: ["*"],
      },
    });

    const integration = new integrations.HttpLambdaIntegration("ApiIntegration", this.apiFn);

    // Public routes - form submissions, no auth required.
    this.api.addRoutes({
      path: "/api/{proxy+}",
      methods: [apigwv2.HttpMethod.ANY],
      integration,
    });

    // Admin routes - overrides the catch-all above with an auth requirement.
    // API Gateway matches the most specific route, so /api/admin/* here
    // takes precedence over the general /api/{proxy+} route.
    this.api.addRoutes({
      path: "/api/admin/{proxy+}",
      methods: [apigwv2.HttpMethod.ANY],
      integration,
      authorizer,
    });

    new cdk.CfnOutput(this, "ApiUrl", { value: this.api.apiEndpoint });
  }
}
