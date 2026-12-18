import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { auth } from "@/lib/auth";
import { blobConfigured, presignPut } from "@/lib/server/blob";
import { AVATAR_MAX_BYTES } from "@/lib/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Step 1 of a profile-picture upload: hand the browser a URL to PUT the image to.
 *   POST /api/avatar/upload  { fileName, fileType, size }
 *   -> { key, uploadUrl, mode, contentType }
 * Mirrors the chat-attachment flow (direct to R2 in production, local disk in dev)
 * but is image-only and capped at 8 MB.
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  let b: { fileName?: string; fileType?: string; size?: number };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  const fileType = (b.fileType || "").toLowerCase();
  if (!fileType.startsWith("image/")) {
    return NextResponse.json({ error: "Please choose an image file." }, { status: 400 });
  }
  if (typeof b.size === "number" && b.size > AVATAR_MAX_BYTES) {
    return NextResponse.json({ error: "Image must be under 8 MB." }, { status: 413 });
  }

  const ext = path.extname(b.fileName || "").slice(0, 8).replace(/[^a-zA-Z0-9.]/g, "") || ".img";
  const key = `avatar-${Date.now()}-${randomUUID()}${ext}`;

  if (blobConfigured()) {
    const uploadUrl = await presignPut(key, fileType);
    return NextResponse.json({ key, uploadUrl, mode: "r2", contentType: fileType });
  }
  return NextResponse.json({ key, uploadUrl: `/api/avatar/blob/${key}`, mode: "local", contentType: fileType });
}
