"use server";

import { z } from "zod";
import { stat, unlink } from "node:fs/promises";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/rbac";
import { canBroadcast } from "@/lib/roles";
import { run, type ActionResult } from "@/lib/actionResult";
import { blobConfigured, headSize, deleteObject, DM_MAX_BYTES } from "@/lib/server/blob";
import { dmFilePath } from "@/lib/server/storage";

const confirmSchema = z.object({
  toUserId: z.string().min(1),
  key: z.string().min(1).max(200),
  fileName: z.string().min(1).max(200),
  fileType: z.string().max(150).default("application/octet-stream"),
  caption: z.string().trim().max(4000).default(""),
});

const sendSchema = z.object({
  toUserId: z.string().min(1),
  body: z.string().trim().min(1, "Message is empty").max(4000, "Message is too long"),
});

const broadcastSchema = z.object({
  groupId: z.string().min(1),
  body: z.string().trim().min(1, "Message is empty").max(4000, "Message is too long"),
});

/** Send a private direct message to another user. */
export async function sendDirectMessage(input: {
  toUserId: string;
  body: string;
}): Promise<ActionResult<{ id: string }>> {
  return run(async () => {
    const me = await requireUser();
    const data = sendSchema.parse(input);
    if (data.toUserId === me.id) return { ok: false, error: "You can't message yourself." };

    const target = await prisma.user.findUnique({ where: { id: data.toUserId }, select: { id: true } });
    if (!target) return { ok: false, error: "That user no longer exists." };

    const msg = await prisma.directMessage.create({
      data: { senderId: me.id, recipientId: data.toUserId, body: data.body },
      select: { id: true },
    });
    return { ok: true, data: { id: msg.id } };
  });
}

export type ConfirmedMessage = {
  id: string;
  body: string;
  senderId: string;
  mine: true;
  createdAt: string;
  read: false;
  file: { name: string; type: string; size: number };
};

/**
 * Step 2 of an attachment upload: after the browser has PUT the file to storage,
 * verify it, enforce the 1 GB cap, and record the DirectMessage.
 */
export async function confirmAttachment(input: {
  toUserId: string;
  key: string;
  fileName: string;
  fileType: string;
  caption?: string;
}): Promise<ActionResult<ConfirmedMessage>> {
  return run(async () => {
    const me = await requireUser();
    const data = confirmSchema.parse(input);
    if (data.toUserId === me.id) return { ok: false, error: "You can't message yourself." };

    const target = await prisma.user.findUnique({ where: { id: data.toUserId }, select: { id: true } });
    if (!target) return { ok: false, error: "That user no longer exists." };

    // Confirm the object really landed and read its true size.
    let size: number | null;
    if (blobConfigured()) {
      size = await headSize(data.key);
    } else {
      try {
        size = (await stat(dmFilePath(data.key))).size;
      } catch {
        size = null;
      }
    }
    if (size == null) return { ok: false, error: "Upload did not complete. Please try again." };
    if (size > DM_MAX_BYTES) {
      if (blobConfigured()) await deleteObject(data.key);
      else await unlink(dmFilePath(data.key)).catch(() => {});
      return { ok: false, error: "File exceeds the 1 GB limit." };
    }

    const msg = await prisma.directMessage.create({
      data: {
        senderId: me.id,
        recipientId: data.toUserId,
        body: data.caption,
        fileKey: data.key,
        fileName: data.fileName,
        fileType: data.fileType,
        fileSize: size,
      },
      select: { id: true, createdAt: true },
    });

    return {
      ok: true,
      data: {
        id: msg.id,
        body: data.caption,
        senderId: me.id,
        mine: true,
        createdAt: msg.createdAt.toISOString(),
        read: false,
        file: { name: data.fileName, type: data.fileType, size },
      },
    };
  });
}

/**
 * Send one combined message to every other member of a team. Each recipient
 * gets it as an ordinary private message (so they can reply one-to-one).
 *   CEO            -> any team
 *   COO / TEAM_LEAD -> their own team only
 */
export async function broadcastMessage(input: {
  groupId: string;
  body: string;
}): Promise<ActionResult<{ count: number }>> {
  return run(async () => {
    const me = await requireUser();
    if (!canBroadcast(me.role)) return { ok: false, error: "You can't send team broadcasts." };

    const { groupId, body } = broadcastSchema.parse(input);
    const teamId = groupId.startsWith("team:") ? groupId.slice("team:".length) : null;
    if (!teamId) return { ok: false, error: "Unknown team." };

    // Only the CEO may target a team other than their own.
    if (me.role !== "CEO" && teamId !== me.teamId) {
      return { ok: false, error: "You can only broadcast to your own team." };
    }

    const members = await prisma.user.findMany({
      where: { teamId, id: { not: me.id } },
      select: { id: true },
    });
    if (members.length === 0) return { ok: false, error: "That team has no other members." };

    await prisma.directMessage.createMany({
      data: members.map((m) => ({ senderId: me.id, recipientId: m.id, body })),
    });
    return { ok: true, data: { count: members.length } };
  });
}

/** Mark a conversation as read (used when the thread is open). */
export async function markConversationRead(otherId: string): Promise<ActionResult> {
  return run(async () => {
    const me = await requireUser();
    await prisma.directMessage.updateMany({
      where: { recipientId: me.id, senderId: otherId, readAt: null },
      data: { readAt: new Date() },
    });
    return { ok: true };
  });
}
