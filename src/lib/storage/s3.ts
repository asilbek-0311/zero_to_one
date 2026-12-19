import "server-only";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * Neon object storage (S3-compatible, path-style only). The bucket is
 * private: browsers upload with a short-lived presigned PUT and read through
 * the `/api/media/[...key]` proxy, which the CDN caches (keys are immutable).
 */

const UPLOAD_TTL_SECONDS = 5 * 60;

interface StorageConfig {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export class StorageNotConfiguredError extends Error {
  constructor() {
    super("Object storage is not configured");
    this.name = "StorageNotConfiguredError";
  }
}

function readConfig(): StorageConfig {
  const config = {
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION,
    bucket: process.env.S3_BUCKET,
    accessKeyId: process.env.S3_ACCESS_KEY_ID,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
  };
  if (Object.values(config).some((v) => !v)) throw new StorageNotConfiguredError();
  return config as StorageConfig;
}

let cached: { client: S3Client; bucket: string } | null = null;

function storage(): { client: S3Client; bucket: string } {
  if (cached) return cached;
  const config = readConfig();
  const client = new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    forcePathStyle: true,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });
  cached = { client, bucket: config.bucket };
  return cached;
}

export function isStorageConfigured(): boolean {
  try {
    readConfig();
    return true;
  } catch {
    return false;
  }
}

export interface UploadTarget {
  url: string;
  /** Headers the browser must send with the PUT (they are part of the signature). */
  headers: Record<string, string>;
  expiresIn: number;
}

/** Presigned PUT for exactly `maxBytes` bytes of `contentType`, valid for 5 minutes. */
export async function createUploadUrl({
  key,
  contentType,
  maxBytes,
}: {
  key: string;
  contentType: string;
  maxBytes: number;
}): Promise<UploadTarget> {
  const { client, bucket } = storage();
  const command = new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType, ContentLength: maxBytes });
  const url = await getSignedUrl(client, command, {
    expiresIn: UPLOAD_TTL_SECONDS,
    signableHeaders: new Set(["content-type", "content-length"]),
  });
  return { url, headers: { "Content-Type": contentType }, expiresIn: UPLOAD_TTL_SECONDS };
}

export interface StoredObjectInfo {
  size: number;
  contentType: string | null;
}

/** Size and type of a stored object, or null when it does not exist. */
export async function headObject(key: string): Promise<StoredObjectInfo | null> {
  const { client, bucket } = storage();
  try {
    const res = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return { size: res.ContentLength ?? 0, contentType: res.ContentType ?? null };
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export interface StoredObject {
  body: ReadableStream;
  size: number | null;
  etag: string | null;
}

export async function getObject(key: string): Promise<StoredObject | null> {
  const { client, bucket } = storage();
  try {
    const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (!res.Body) return null;
    return { body: res.Body.transformToWebStream(), size: res.ContentLength ?? null, etag: res.ETag ?? null };
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

/** Deleting a missing key succeeds (S3 semantics). */
export async function deleteObject(key: string): Promise<void> {
  const { client, bucket } = storage();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

function isNotFound(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const name = "name" in error ? error.name : undefined;
  const status =
    "$metadata" in error && typeof error.$metadata === "object" && error.$metadata !== null && "httpStatusCode" in error.$metadata
      ? error.$metadata.httpStatusCode
      : undefined;
  return name === "NotFound" || name === "NoSuchKey" || status === 404;
}
