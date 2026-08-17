// Phase 1 placeholder Lambda handler.
//
// This exists so the API Gateway + Lambda infrastructure (see /infra) is
// deployable and testable end-to-end before the real backend logic is
// ported over.
//
// Phase 2 replaces this file's contents with the actual Express/tRPC app
// wrapped for Lambda, e.g.:
//
//   import serverlessHttp from "serverless-http";
//   import { createApp } from "./_core/app"; // refactored Express app factory
//   export const handler = serverlessHttp(createApp());
//
// For now it just proves the wiring (API Gateway -> Lambda -> DynamoDB/S3
// permissions) is correct.

import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyResultV2> => {
  return {
    statusCode: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      ok: true,
      message: "Epicardz API placeholder - Phase 2 will wire up the real routes here.",
      path: event.rawPath,
    }),
  };
};
