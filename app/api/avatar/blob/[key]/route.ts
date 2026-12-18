import { NextResponse } from "next/server";
import { createWriteStream } from "node:fs";
import { stat, unlink } from "node:fs/promises";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { auth } from "@/lib/auth";
import { avatarFilePath, AVATAR_MAX_BYTES } from "@/lib/server/storage";
import { blobConfigured } from "@/lib/server/blob";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Local-dev disk storage for profile pictures (used only when R2 is NOT
 * configured; in production the browser PUTs straight to R2).
 *   PUT /api/avatar/blob/<key>  -> streams the raw image to disk (<= 8 MB)
 */
export async function PUT(req: Request, { params }: { params: { key: string } }) {
  if (blobConfigured()) return NextResponse.json({ error: "not available" }, { status: 404 });
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  if (!req.body) return NextResponse.json({ error: "empty body" }, { status: 400 });

  let dest: string;
  try {
    dest = avatarFilePath(params.key);
  } catch {
    return NextResponse.json({ error: "bad key" }, { status: 400 });
  }

  let written = 0;
  let tooLarge = false;
  const counter = new Transform({
    transform(chunk, _enc, cb) {
      written += chunk.length;
      if (written > AVATAR_MAX_BYTES) {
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
    if (tooLarge) return NextResponse.json({ error: "Image must be under 8 MB." }, { status: 413 });
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
  // sanity: make sure something landed
  try {
    await stat(dest);
  } catch {
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, size: written });
}
