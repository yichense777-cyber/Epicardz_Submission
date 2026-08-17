import * as cdk from "aws-cdk-lib";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as targets from "aws-cdk-lib/aws-route53-targets";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as s3deploy from "aws-cdk-lib/aws-s3-deployment";
import { Construct } from "constructs";
import * as path from "path";

export interface DemoStackProps extends cdk.StackProps {
  hostedZone: route53.IHostedZone;
}

const DEMO_DOMAIN = "v2-demo.epicardz.com";

/**
 * Plan §3.5: throwaway infra-validation demo. Proves the ACM cert +
 * CloudFront + S3 + Route 53 automation actually works end-to-end under the
 * real epicardz.com domain, before Phase 5's cutover depends on the same
 * mechanics for real. Deliberately a separate stack from Epicardz-Frontend
 * so it can be torn down independently once it's served its purpose - the
 * bucket uses DESTROY/autoDeleteObjects unlike the app's real buckets,
 * which RETAIN.
 */
export class DemoStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: DemoStackProps) {
    super(scope, id, props);

    const certificate = new acm.Certificate(this, "DemoCertificate", {
      domainName: DEMO_DOMAIN,
      validation: acm.CertificateValidation.fromDns(props.hostedZone),
    });

    const bucket = new s3.Bucket(this, "DemoBucket", {
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const distribution = new cloudfront.Distribution(this, "DemoDistribution", {
      defaultRootObject: "index.html",
      domainNames: [DEMO_DOMAIN],
      certificate,
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(bucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
    });

    new s3deploy.BucketDeployment(this, "DeployDemoSite", {
      sources: [s3deploy.Source.asset(path.join(__dirname, "..", "demo-site"))],
      destinationBucket: bucket,
      distribution,
      distributionPaths: ["/*"],
    });

    new route53.ARecord(this, "DemoAliasRecord", {
      zone: props.hostedZone,
      recordName: "v2-demo",
      target: route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(distribution)),
    });

    new cdk.CfnOutput(this, "DemoUrl", { value: `https://${DEMO_DOMAIN}` });
  }
}
