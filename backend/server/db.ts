import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { InsertUser, users } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// --- Form submissions (DynamoDB) ---
//
// Three tables (BuyerSubmissions, SellerSubmissions, FanaticsSubmissions),
// provisioned in infra/lib/data-stack.ts. Table names come from env vars
// wired up in infra/lib/api-stack.ts - never hardcoded.

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

type SubmissionTableEnvVar =
  | "BUYER_SUBMISSIONS_TABLE"
  | "SELLER_SUBMISSIONS_TABLE"
  | "FANATICS_SUBMISSIONS_TABLE";

function submissionTableName(envVar: SubmissionTableEnvVar): string {
  const name = process.env[envVar];
  if (!name) {
    throw new Error(`${envVar} environment variable is not set`);
  }
  return name;
}

async function insertSubmission(
  envVar: SubmissionTableEnvVar,
  item: Record<string, unknown>
): Promise<void> {
  await ddb.send(
    new PutCommand({
      TableName: submissionTableName(envVar),
      Item: { ...item, recordType: "SUBMISSION" },
    })
  );
}

async function setSubmissionPdfUrl(
  envVar: SubmissionTableEnvVar,
  submissionId: string,
  pdfUrl: string
): Promise<void> {
  await ddb.send(
    new UpdateCommand({
      TableName: submissionTableName(envVar),
      Key: { submissionId },
      UpdateExpression: "SET pdfUrl = :pdfUrl",
      ExpressionAttributeValues: { ":pdfUrl": pdfUrl },
    })
  );
}

export async function insertBuyerSubmission(item: Record<string, unknown>): Promise<void> {
  await insertSubmission("BUYER_SUBMISSIONS_TABLE", item);
}

export async function setBuyerSubmissionPdfUrl(submissionId: string, pdfUrl: string): Promise<void> {
  await setSubmissionPdfUrl("BUYER_SUBMISSIONS_TABLE", submissionId, pdfUrl);
}

export async function insertSellerSubmission(item: Record<string, unknown>): Promise<void> {
  await insertSubmission("SELLER_SUBMISSIONS_TABLE", item);
}

export async function setSellerSubmissionPdfUrl(submissionId: string, pdfUrl: string): Promise<void> {
  await setSubmissionPdfUrl("SELLER_SUBMISSIONS_TABLE", submissionId, pdfUrl);
}

export async function insertFanaticsSubmission(item: Record<string, unknown>): Promise<void> {
  await insertSubmission("FANATICS_SUBMISSIONS_TABLE", item);
}

export async function setFanaticsSubmissionPdfUrl(submissionId: string, pdfUrl: string): Promise<void> {
  await setSubmissionPdfUrl("FANATICS_SUBMISSIONS_TABLE", submissionId, pdfUrl);
}

// TODO: add admin read queries (Phase 3) here as your schema grows.
