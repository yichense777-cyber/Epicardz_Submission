import serverlessHttp from "serverless-http";
import { createApp } from "./_core/app";

export const handler = serverlessHttp(createApp());
