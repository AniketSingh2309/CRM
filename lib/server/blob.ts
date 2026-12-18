// Attachment storage abstraction.
//
// Production (serverless, e.g. Vercel/Netlify): Cloudflare R2 via presigned URLs,
// so the browser uploads/downloads DIRECTLY to R2 and large files never pass
// through a serverless function (which caps request bodies and run time).
//
// Local dev (no R2 env): falls back to disk under /storage/dm, served by the
// local blob route. The client flow (get URL -> PUT -> confirm) is identical,
// so nothing platform-specific leaks into the UI.
import { AwsClient } from "aws4fetch";

export const DM_MAX_BYTES = 1024 * 1024 * 1024; // 1 GiB

const R2_ENDPOINT = process.env.R2_ENDPOINT; // https://<accountid>.r2.cloudflarestorage.com
const R2_BUCKET = process.env.R2_BUCKET;
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;

/** True when R2 is configured (production). Otherwise we use local disk. */
export function blobConfigured(): boolean {
  return Boolean(R2_ENDPOINT && R2_BUCKET && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY);
}

function client(): AwsClient {
  return new AwsClient({
    accessKeyId: R2_ACCESS_KEY_ID!,
    secretAccessKey: R2_SECRET_ACCESS_KEY!,
    service: "s3",
    region: "auto",
  });
}

function objectUrl(key: string): string {
  return `${R2_ENDPOINT!.replace(/\/$/, "")}/${R2_BUCKET}/${encodeURIComponent(key)}`;
}

/**
 * A presigned PUT URL the browser uploads the raw file to (R2 mode only).
 * Only `host` is signed, so the browser may send Content-Type as an unsigned
 * header — R2 stores it — without risking a signature mismatch.
 */
export async function presignPut(key: string, _contentType: string, expiresSec = 900): Promise<string> {
  const url = new URL(objectUrl(key));
  url.searchParams.set("X-Amz-Expires", String(expiresSec));
  const signed = await client().sign(new Request(url, { method: "PUT" }), { aws: { signQuery: true } });
  return signed.url;
}

/** A presigned GET URL for downloading/previewing (R2 mode only). */
export async function presignGet(key: string, downloadName?: string, expiresSec = 900): Promise<string> {
  const url = new URL(objectUrl(key));
  url.searchParams.set("X-Amz-Expires", String(expiresSec));
  if (downloadName) {
    url.searchParams.set(
      "response-content-disposition",
      `attachment; filename="${downloadName.replace(/["\\\r\n]/g, "_")}"`
    );
  }
  const signed = await client().sign(new URL(url).toString(), {
    method: "GET",
    aws: { signQuery: true },
  });
  return signed.url;
}

/** Verify an uploaded object exists and return its real byte size (R2 mode). */
export async function headSize(key: string): Promise<number | null> {
  const signed = await client().sign(new Request(objectUrl(key), { method: "HEAD" }));
  const res = await fetch(signed);
  if (!res.ok) return null;
  const len = Number(res.headers.get("content-length") || 0);
  return Number.isFinite(len) ? len : null;
}

/** Delete an object (used to clean up an over-limit upload). Best-effort. */
export async function deleteObject(key: string): Promise<void> {
  try {
    const signed = await client().sign(new Request(objectUrl(key), { method: "DELETE" }));
    await fetch(signed);
  } catch {
    /* best-effort */
  }
}
