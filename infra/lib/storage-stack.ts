import * as cdk from "aws-cdk-lib";
import * as s3 from "aws-cdk-lib/aws-s3";
import { Construct } from "constructs";

/**
 * Bucket for generated PDFs, uploaded item photos, and signatures.
 * Private - the backend hands out short-lived presigned URLs when the
 * admin dashboard needs to display something, nothing here is public.
 *
 * (The frontend's static-site bucket lives in frontend-stack.ts instead of
 * here - it needs to sit in the same stack as its CloudFront distribution
 * and bucket deployment, otherwise the origin-access-control bucket policy
 * and the deployment's cross-references create a cyclic stack dependency.)
 */
export class StorageStack extends cdk.Stack {
  public readonly filesBucket: s3.Bucket;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    this.filesBucket = new s3.Bucket(this, "FilesBucket", {
      bucketName: undefined, // let CDK generate a globally-unique name
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      versioned: true,
      cors: [
        {
          allowedMethods: [s3.HttpMethods.PUT, s3.HttpMethods.GET],
          allowedOrigins: ["*"], // tighten to the real domain once known
          allowedHeaders: ["*"],
        },
      ],
      lifecycleRules: [
        {
          id: "AbortIncompleteMultipartUploads",
          abortIncompleteMultipartUploadAfter: cdk.Duration.days(7),
        },
      ],
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });
  }
}
