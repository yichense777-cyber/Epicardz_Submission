import * as cdk from "aws-cdk-lib";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as s3deploy from "aws-cdk-lib/aws-s3-deployment";
import { Construct } from "constructs";
import * as path from "path";
import * as fs from "fs";

export interface FrontendStackProps extends cdk.StackProps {
  apiUrl: string;
}

/**
 * Serves the Vite build (frontend/dist) from S3 via CloudFront, using
 * Origin Access Control so the bucket itself stays fully private.
 *
 * The bucket, distribution, and deployment all live in THIS stack
 * deliberately - splitting the bucket into a different stack than its
 * distribution creates a cyclic cross-stack dependency (the OAC bucket
 * policy needs the distribution's ARN, while the deployment needs the
 * bucket), which CDK will refuse to synthesize.
 *
 * Custom domain (form.epicardz.com) is intentionally NOT wired up yet -
 * that needs an ACM certificate + Route 53 hosted zone details specific to
 * your account, which belongs in Phase 5 (cutover) once the app is
 * verified working on the CloudFront default domain first (Phase 4).
 */
export class FrontendStack extends cdk.Stack {
  public readonly distribution: cloudfront.Distribution;
  public readonly frontendBucket: s3.Bucket;

  constructor(scope: Construct, id: string, props: FrontendStackProps) {
    super(scope, id, props);

    this.frontendBucket = new s3.Bucket(this, "FrontendBucket", {
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    this.distribution = new cloudfront.Distribution(this, "FrontendDistribution", {
      defaultRootObject: "index.html",
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(this.frontendBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
      // Single-page app: unknown paths (client-side routes like /buyer,
      // /seller, /admin/dashboard) should fall back to index.html instead
      // of a CloudFront 403/404.
      errorResponses: [
        { httpStatus: 403, responseHttpStatus: 200, responsePagePath: "/index.html" },
        { httpStatus: 404, responseHttpStatus: 200, responsePagePath: "/index.html" },
      ],
    });

    // Only deploy the build output if it actually exists yet (Phase 1 runs
    // before `npm run build --workspace frontend` has ever been executed).
    const frontendDist = path.join(__dirname, "..", "..", "frontend", "dist");
    if (fs.existsSync(frontendDist)) {
      new s3deploy.BucketDeployment(this, "DeployFrontend", {
        sources: [s3deploy.Source.asset(frontendDist)],
        destinationBucket: this.frontendBucket,
        distribution: this.distribution,
        distributionPaths: ["/*"],
      });
    }

    new cdk.CfnOutput(this, "DistributionDomainName", {
      value: this.distribution.distributionDomainName,
    });
    new cdk.CfnOutput(this, "ApiUrlForFrontendBuild", {
      value: props.apiUrl,
      description: "Set this as VITE_API_URL before running the frontend build",
    });
  }
}
