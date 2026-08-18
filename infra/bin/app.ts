#!/usr/bin/env node
import "source-map-support/register";
import * as cdk from "aws-cdk-lib";
import { DataStack } from "../lib/data-stack";
import { StorageStack } from "../lib/storage-stack";
import { AuthStack } from "../lib/auth-stack";
import { ApiStack } from "../lib/api-stack";
import { FrontendStack } from "../lib/frontend-stack";
import { DnsStack } from "../lib/dns-stack";
import { DemoStack } from "../lib/demo-stack";

const app = new cdk.App();

const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: process.env.CDK_DEFAULT_REGION ?? "us-east-1",
};

const dnsStack = new DnsStack(app, "Epicardz-Dns", { env });

new DemoStack(app, "Epicardz-Demo", { env, hostedZone: dnsStack.hostedZone });

const dataStack = new DataStack(app, "Epicardz-Data", { env });
const storageStack = new StorageStack(app, "Epicardz-Storage", { env });
const authStack = new AuthStack(app, "Epicardz-Auth", { env });

const apiStack = new ApiStack(app, "Epicardz-Api", {
  env,
  buyerSubmissionsTable: dataStack.buyerSubmissionsTable,
  sellerSubmissionsTable: dataStack.sellerSubmissionsTable,
  fanaticsSubmissionsTable: dataStack.fanaticsSubmissionsTable,
  filesBucket: storageStack.filesBucket,
  userPool: authStack.userPool,
  userPoolClient: authStack.userPoolClient,
  hostedZone: dnsStack.hostedZone,
});

new FrontendStack(app, "Epicardz-Frontend", {
  env,
  apiUrl: apiStack.api.apiEndpoint,
});
