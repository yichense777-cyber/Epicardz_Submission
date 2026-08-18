import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3 = new S3Client({});

function getBucketName(): string {
  const bucket = process.env.FILES_BUCKET;
  if (!bucket) {
    throw new Error("FILES_BUCKET environment variable is not set");
  }
  return bucket;
}

export async function storagePut(
  key: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream"
): Promise<{ key: string }> {
  await s3.send(
    new PutObjectCommand({
      Bucket: getBucketName(),
      Key: key,
      Body: data,
      ContentType: contentType,
    })
  );
  return { key };
}

/** Short-lived signed URL for reading a private object - used by the admin dashboard (Phase 3). */
export async function storageGetSignedUrl(
  key: string,
  expiresInSeconds = 900
): Promise<string> {
  return getSignedUrl(
    s3,
    new GetObjectCommand({ Bucket: getBucketName(), Key: key }),
    { expiresIn: expiresInSeconds }
  );
}

/** Decodes a `data:<mime>;base64,<data>` URL into raw bytes + the type info needed to store it. */
export function decodeBase64DataUrl(dataUrl: string): {
  buffer: Buffer;
  contentType: string;
  extension: string;
} {
  const match = dataUrl.match(/^data:([a-zA-Z0-9.+-]+\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  const contentType = match?.[1] ?? "application/octet-stream";
  const base64Data = match ? match[2] : dataUrl;
  const extension = contentType.split("/")[1]?.replace("jpeg", "jpg") ?? "bin";
  return { buffer: Buffer.from(base64Data, "base64"), contentType, extension };
}

/** Decodes a base64 data URL and uploads it, appending the detected extension to `keyWithoutExt`. */
export async function storagePutBase64(
  keyWithoutExt: string,
  dataUrl: string
): Promise<string> {
  const { buffer, contentType, extension } = decodeBase64DataUrl(dataUrl);
  const { key } = await storagePut(`${keyWithoutExt}.${extension}`, buffer, contentType);
  return key;
}
