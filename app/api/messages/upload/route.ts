import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { blobConfigured, presignPut, DM_MAX_BYTES } from "@/lib/server/blob";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Step 1 of an attachment upload: hand the browser a URL to PUT the file to.
 *   POST /api/messages/upload  { to, fileName, fileType, size }
 *   -> { key, uploadUrl, mode }   mode = "r2" | "local"
 * The browser then PUTs the raw file to uploadUrl (direct to R2 in production,
 * so the file never passes through a serverless function), and finally calls
 * the confirmAttachment server action to record the message.
 */
export async function POST(req: Request) {
  const session = await auth();
  const me = session?.user?.id;
  if (!me) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  let b: { to?: string; group?: string; fileName?: string; fileType?: string; size?: number };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  if (typeof b.size === "number" && b.size > DM_MAX_BYTES) {
    return NextResponse.json({ error: "File exceeds the 1 GB limit." }, { status: 413 });
  }

  // Target is either a direct-message recipient (`to`) or a group (`group`).
  if (b.group) {
    const member = await prisma.chatGroupMember.findUnique({
      where: { groupId_userId: { groupId: b.group, userId: me } },
      select: { groupId: true },
    });
    if (!member) return NextResponse.json({ error: "You're not a member of this group." }, { status: 403 });
  } else {
    const to = b.to;
    if (!to) return NextResponse.json({ error: "missing recipient" }, { status: 400 });
    if (to === me) return NextResponse.json({ error: "You can't message yourself." }, { status: 400 });
    const target = await prisma.user.findUnique({ where: { id: to }, select: { id: true } });
    if (!target) return NextResponse.json({ error: "That user no longer exists." }, { status: 404 });
  }

  const fileName = (b.fileName || "file").slice(0, 200);
  const fileType = (b.fileType || "application/octet-stream").slice(0, 150);
  const ext = path.extname(fileName).slice(0, 12).replace(/[^a-zA-Z0-9.]/g, "");
  const key = `${Date.now()}-${randomUUID()}${ext}`;

  if (blobConfigured()) {
    const uploadUrl = await presignPut(key, fileType);
    return NextResponse.json({ key, uploadUrl, mode: "r2", contentType: fileType });
  }
  // Local dev: the browser PUTs to our own disk-backed route.
  return NextResponse.json({ key, uploadUrl: `/api/messages/blob/${key}`, mode: "local", contentType: fileType });
}
