import * as cdk from "aws-cdk-lib";
import * as route53 from "aws-cdk-lib/aws-route53";
import { Construct } from "constructs";

/**
 * Route 53 hosted zone for epicardz.com, migrating DNS management from
 * Google Cloud DNS (the domain's current nameservers) into this account so
 * the rest of the plan's DNS automation (ACM validation, CloudFront alias,
 * SES DKIM) can actually work as CDK constructs instead of manual steps.
 *
 * Creating this zone does NOT affect live traffic by itself - nothing
 * resolves here until the domain's nameservers are updated at the
 * registrar (a manual step only the domain owner can do). The records
 * below mirror what's live today via Google Cloud DNS, so that cutover is
 * a no-op for existing traffic other than the nameserver change itself.
 *
 * `form.epicardz.com` -> cname.manus.space is intentionally kept as-is
 * here; Phase 5 replaces this record with an alias to the new CloudFront
 * distribution once the AWS-hosted app is verified working.
 */
export class DnsStack extends cdk.Stack {
  public readonly hostedZone: route53.HostedZone;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    this.hostedZone = new route53.HostedZone(this, "EpicardzZone", {
      zoneName: "epicardz.com",
    });

    new route53.ARecord(this, "ApexARecord", {
      zone: this.hostedZone,
      target: route53.RecordTarget.fromIpAddresses(
        "104.18.26.246",
        "104.18.27.246"
      ),
    });

    new route53.CnameRecord(this, "WwwCnameRecord", {
      zone: this.hostedZone,
      recordName: "www",
      domainName: "epicardz.com",
    });

    new route53.CnameRecord(this, "FormCnameRecord", {
      zone: this.hostedZone,
      recordName: "form",
      domainName: "cname.manus.space",
    });

    new cdk.CfnOutput(this, "NameServers", {
      value: cdk.Fn.join(", ", this.hostedZone.hostedZoneNameServers ?? []),
      description: "Set these as epicardz.com's nameservers at your registrar",
    });
    new cdk.CfnOutput(this, "HostedZoneId", {
      value: this.hostedZone.hostedZoneId,
    });
  }
}
