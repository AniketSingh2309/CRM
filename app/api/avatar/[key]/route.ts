import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { auth } from "@/lib/auth";
import { avatarFilePath } from "@/lib/server/storage";
import { blobConfigured, presignGet } from "@/lib/server/blob";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TYPE_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".bmp": "image/bmp",
  ".avif": "image/avif",
};

/**
 * Serve a profile picture to ANY signed-in user (profile pictures are visible to
 * everyone in the CRM). Production (R2): 302 to a short-lived presigned URL.
 * Local dev: stream the image from disk.
 */
export async function GET(_req: Request, { params }: { params: { key: string } }) {
  const session = await auth();
  if (!session?.user?.id) return new Response("unauthenticated", { status: 401 });

  if (blobConfigured()) {
    const url = await presignGet(params.key);
    return Response.redirect(url, 302);
  }

  let full: string;
  let size: number;
  try {
    full = avatarFilePath(params.key);
    size = (await stat(full)).size;
  } catch {
    return new Response("not found", { status: 404 });
  }

  const ext = (params.key.match(/\.[a-zA-Z0-9]+$/)?.[0] || "").toLowerCase();
  const type = TYPE_BY_EXT[ext] || "application/octet-stream";
  const stream = Readable.toWeb(createReadStream(full)) as ReadableStream;
  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": type,
      "Content-Length": String(size),
      "Cache-Control": "private, max-age=3600",
    },
  });
}
