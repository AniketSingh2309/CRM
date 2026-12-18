import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dmFilePath } from "@/lib/server/storage";
import { blobConfigured, presignGet } from "@/lib/server/blob";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Single auth'd entry point for an attachment. Checks the viewer is the sender
 * or recipient, then:
 *   - production (R2): 302-redirects to a short-lived presigned URL (the big
 *     file streams browser<->R2 directly, never through this function);
 *   - local dev: streams the file from disk, with range support.
 *   ?download=1 forces a download instead of inline preview.
 */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const session = await auth();
  const me = session?.user?.id;
  if (!me) return new Response("unauthenticated", { status: 401 });

  const msg = await prisma.directMessage.findUnique({
    where: { id: params.id },
    select: { senderId: true, recipientId: true, fileKey: true, fileName: true, fileType: true },
  });
  if (!msg || !msg.fileKey) return new Response("not found", { status: 404 });
  if (msg.senderId !== me && msg.recipientId !== me) return new Response("forbidden", { status: 403 });

  const forceDownload = new URL(req.url).searchParams.get("download") === "1";
  const name = (msg.fileName || "file").replace(/["\\\r\n]/g, "_");
  const type = msg.fileType || "application/octet-stream";

  if (blobConfigured()) {
    const url = await presignGet(msg.fileKey, forceDownload ? name : undefined);
    return Response.redirect(url, 302);
  }

  // Local dev: stream from disk.
  let full: string;
  let size: number;
  try {
    full = dmFilePath(msg.fileKey);
    size = (await stat(full)).size;
  } catch {
    return new Response("file missing", { status: 404 });
  }
  const disposition = `${forceDownload ? "attachment" : "inline"}; filename="${name}"`;

  const range = req.headers.get("range");
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    if (m) {
      let start = m[1] ? parseInt(m[1], 10) : 0;
      let end = m[2] ? parseInt(m[2], 10) : size - 1;
      if (Number.isNaN(start)) start = 0;
      if (Number.isNaN(end) || end >= size) end = size - 1;
      if (start > end || start >= size) {
        return new Response("range not satisfiable", { status: 416, headers: { "Content-Range": `bytes */${size}` } });
      }
      const stream = Readable.toWeb(createReadStream(full, { start, end })) as ReadableStream;
      return new Response(stream, {
        status: 206,
        headers: {
          "Content-Type": type,
          "Content-Disposition": disposition,
          "Content-Length": String(end - start + 1),
          "Content-Range": `bytes ${start}-${end}/${size}`,
          "Accept-Ranges": "bytes",
          "Cache-Control": "private, max-age=3600",
        },
      });
    }
  }
  const stream = Readable.toWeb(createReadStream(full)) as ReadableStream;
  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": type,
      "Content-Disposition": disposition,
      "Content-Length": String(size),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
