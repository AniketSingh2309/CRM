import { NextResponse } from "next/server";
import { createWriteStream, createReadStream } from "node:fs";
import { stat, unlink } from "node:fs/promises";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { auth } from "@/lib/auth";
import { dmFilePath } from "@/lib/server/storage";
import { DM_MAX_BYTES, blobConfigured } from "@/lib/server/blob";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Local-dev disk storage for attachments (used only when R2 is NOT configured;
 * in production the browser PUTs straight to R2 and never hits this route).
 *   PUT /api/messages/blob/<key>  -> streams the raw body to disk (<= 1 GiB)
 *   GET /api/messages/blob/<key>  -> streams it back, with range support
 */
export async function PUT(req: Request, { params }: { params: { key: string } }) {
  if (blobConfigured()) return NextResponse.json({ error: "not available" }, { status: 404 });
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  if (!req.body) return NextResponse.json({ error: "empty body" }, { status: 400 });

  let dest: string;
  try {
    dest = dmFilePath(params.key);
  } catch {
    return NextResponse.json({ error: "bad key" }, { status: 400 });
  }

  let written = 0;
  let tooLarge = false;
  const counter = new Transform({
    transform(chunk, _enc, cb) {
      written += chunk.length;
      if (written > DM_MAX_BYTES) {
        tooLarge = true;
        cb(new Error("TOO_LARGE"));
        return;
      }
      cb(null, chunk);
    },
  });

  try {
    await pipeline(Readable.fromWeb(req.body as any), counter, createWriteStream(dest));
  } catch {
    await unlink(dest).catch(() => {});
    if (tooLarge) return NextResponse.json({ error: "File exceeds the 1 GB limit." }, { status: 413 });
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, size: written });
}

export async function GET(req: Request, { params }: { params: { key: string } }) {
  const session = await auth();
  if (!session?.user?.id) return new Response("unauthenticated", { status: 401 });

  let full: string;
  let size: number;
  try {
    full = dmFilePath(params.key);
    size = (await stat(full)).size;
  } catch {
    return new Response("not found", { status: 404 });
  }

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
    headers: { "Content-Length": String(size), "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600" },
  });
}
