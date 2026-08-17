import * as cdk from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import { Construct } from "constructs";

/**
 * DynamoDB tables replacing the original MySQL `formSubmissions`,
 * `sellerSubmissions`, and `fanaticsSubmissions` tables.
 *
 * Design notes:
 * - One table per form type. The access pattern is simple (write on
 *   submit, occasionally list for the admin dashboard), so a single-table
 *   design would add complexity without a real benefit here.
 * - Partition key: `submissionId` (string - generate with ulid() in the
 *   Lambda so IDs sort roughly chronologically and are safe to expose in
 *   URLs, unlike the old auto-increment integer IDs).
 * - A GSI (`byCreatedAt`) lets the admin dashboard query submissions in
 *   chronological order without a full table Scan. It uses a constant
 *   partition value since there's only ever one "stream" of submissions
 *   per table - this is a standard DynamoDB pattern for "list everything,
 *   newest first" access patterns.
 * - IMPORTANT: item photos and signatures must NOT be stored inline as
 *   base64 here (the old MySQL `longtext` columns did this). DynamoDB caps
 *   items at 400KB total. Store those as S3 objects (see storage-stack.ts)
 *   and keep only the S3 keys/URLs in these tables.
 */
export class DataStack extends cdk.Stack {
  public readonly buyerSubmissionsTable: dynamodb.Table;
  public readonly sellerSubmissionsTable: dynamodb.Table;
  public readonly fanaticsSubmissionsTable: dynamodb.Table;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    this.buyerSubmissionsTable = this.createSubmissionsTable("BuyerSubmissions");
    this.sellerSubmissionsTable = this.createSubmissionsTable("SellerSubmissions");
    this.fanaticsSubmissionsTable = this.createSubmissionsTable("FanaticsSubmissions");
  }

  private createSubmissionsTable(name: string): dynamodb.Table {
    const table = new dynamodb.Table(this, name, {
      tableName: `Epicardz-${name}`,
      partitionKey: { name: "submissionId", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      encryption: dynamodb.TableEncryption.AWS_MANAGED,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      // RETAIN so an accidental `cdk destroy` can never wipe out real
      // customer submissions. Change deliberately if you ever need to.
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    table.addGlobalSecondaryIndex({
      indexName: "byCreatedAt",
      partitionKey: { name: "recordType", type: dynamodb.AttributeType.STRING }, // constant value, e.g. "SUBMISSION"
      sortKey: { name: "createdAt", type: dynamodb.AttributeType.STRING }, // ISO-8601 string, sorts correctly as text
      projectionType: dynamodb.ProjectionType.ALL,
    });

    return table;
  }
}
