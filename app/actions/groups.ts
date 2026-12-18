"use server";

import { z } from "zod";
import { stat, unlink } from "node:fs/promises";
import { prisma } from "@/lib/db";
import { requireUser, canCreateGroup, canManageSettings } from "@/lib/rbac";
import { run, type ActionResult } from "@/lib/actionResult";
import { blobConfigured, headSize, deleteObject, DM_MAX_BYTES } from "@/lib/server/blob";
import { dmFilePath } from "@/lib/server/storage";
import { getGroupDetail, type GroupChatMessage, type GroupDetail } from "@/lib/queries/groups";
import type { Role } from "@prisma/client";

const createSchema = z.object({
  name: z.string().trim().min(1, "Group name is required").max(80, "Group name is too long"),
  memberIds: z.array(z.string().min(1)).max(200).default([]),
});

const sendSchema = z.object({
  groupId: z.string().min(1),
  body: z.string().trim().min(1, "Message is empty").max(4000, "Message is too long"),
});

const confirmSchema = z.object({
  groupId: z.string().min(1),
  key: z.string().min(1).max(200),
  fileName: z.string().min(1).max(200),
  fileType: z.string().max(150).default("application/octet-stream"),
  caption: z.string().trim().max(4000).default(""),
});

/** Membership check used by every member-only action. Returns the group row. */
async function requireMembership(groupId: string, userId: string) {
  const member = await prisma.chatGroupMember.findUnique({
    where: { groupId_userId: { groupId, userId } },
    select: { groupId: true },
  });
  if (!member) return null;
  return prisma.chatGroup.findUnique({ where: { id: groupId }, select: { id: true, name: true, createdById: true } });
}

/** True if the user may administer the group (its creator, or a CEO/ADMIN). */
function canAdminGroup(group: { createdById: string }, user: { id: string; role: Role }): boolean {
  return group.createdById === user.id || canManageSettings(user.role);
}

/** Create a group chat with the given members (the creator is always included). */
export async function createGroup(input: {
  name: string;
  memberIds: string[];
}): Promise<ActionResult<{ id: string }>> {
  return run(async () => {
    const me = await requireUser();
    if (!canCreateGroup(me.role)) return { ok: false, error: "Only managers and team leads can create groups." };
    const data = createSchema.parse(input);

    // keep only real users, include the creator, drop dups
    const ids = [...new Set([me.id, ...data.memberIds])];
    const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true } });
    const memberIds = users.map((u) => u.id);
    if (memberIds.length < 2) return { ok: false, error: "Add at least one other person to the group." };

    const group = await prisma.chatGroup.create({
      data: {
        name: data.name,
        createdById: me.id,
        members: { create: memberIds.map((userId) => ({ userId })) },
      },
      select: { id: true },
    });
    return { ok: true, data: { id: group.id } };
  });
}

/** Rename a group (owner or admin only). */
export async function renameGroup(groupId: string, name: string): Promise<ActionResult> {
  return run(async () => {
    const me = await requireUser();
    const group = await requireMembership(groupId, me.id);
    if (!group) return { ok: false, error: "Group not found." };
    if (!canAdminGroup(group, me)) return { ok: false, error: "Only the group owner can rename it." };
    const clean = name.trim().slice(0, 80);
    if (!clean) return { ok: false, error: "Group name is required." };
    await prisma.chatGroup.update({ where: { id: groupId }, data: { name: clean } });
    return { ok: true };
  });
}

/** Add members to a group (owner or admin only). */
export async function addGroupMembers(groupId: string, userIds: string[]): Promise<ActionResult<{ added: number }>> {
  return run(async () => {
    const me = await requireUser();
    const group = await requireMembership(groupId, me.id);
    if (!group) return { ok: false, error: "Group not found." };
    if (!canAdminGroup(group, me)) return { ok: false, error: "Only the group owner can add members." };

    const ids = [...new Set(userIds.filter(Boolean))];
    const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true } });
    if (users.length === 0) return { ok: false, error: "No valid users to add." };

    const res = await prisma.chatGroupMember.createMany({
      data: users.map((u) => ({ groupId, userId: u.id })),
      skipDuplicates: true,
    });
    return { ok: true, data: { added: res.count } };
  });
}

/** Remove a member from a group (owner or admin only; can't remove the owner). */
export async function removeGroupMember(groupId: string, userId: string): Promise<ActionResult> {
  return run(async () => {
    const me = await requireUser();
    const group = await requireMembership(groupId, me.id);
    if (!group) return { ok: false, error: "Group not found." };
    if (!canAdminGroup(group, me)) return { ok: false, error: "Only the group owner can remove members." };
    if (userId === group.createdById) return { ok: false, error: "The owner can't be removed. Delete the group instead." };

    await prisma.chatGroupMember.deleteMany({ where: { groupId, userId } });
    return { ok: true };
  });
}

/** Leave a group. If the owner leaves, ownership passes to the oldest remaining member. */
export async function leaveGroup(groupId: string): Promise<ActionResult<{ deleted: boolean }>> {
  return run(async () => {
    const me = await requireUser();
    const group = await requireMembership(groupId, me.id);
    if (!group) return { ok: false, error: "Group not found." };

    await prisma.chatGroupMember.deleteMany({ where: { groupId, userId: me.id } });

    const remaining = await prisma.chatGroupMember.findMany({
      where: { groupId },
      orderBy: { joinedAt: "asc" },
      select: { userId: true },
    });
    if (remaining.length === 0) {
      await prisma.chatGroup.delete({ where: { id: groupId } });
      return { ok: true, data: { deleted: true as boolean } };
    }
    if (group.createdById === me.id) {
      await prisma.chatGroup.update({ where: { id: groupId }, data: { createdById: remaining[0].userId } });
    }
    return { ok: true, data: { deleted: false as boolean } };
  });
}

/** Delete a group and all its messages (owner or admin only). */
export async function deleteGroup(groupId: string): Promise<ActionResult> {
  return run(async () => {
    const me = await requireUser();
    const group = await requireMembership(groupId, me.id);
    if (!group) return { ok: false, error: "Group not found." };
    if (!canAdminGroup(group, me)) return { ok: false, error: "Only the group owner can delete it." };
    await prisma.chatGroup.delete({ where: { id: groupId } });
    return { ok: true };
  });
}

/** Post a text message to a group (members only). */
export async function sendGroupMessage(input: {
  groupId: string;
  body: string;
}): Promise<ActionResult<{ id: string }>> {
  return run(async () => {
    const me = await requireUser();
    const data = sendSchema.parse(input);
    const group = await requireMembership(data.groupId, me.id);
    if (!group) return { ok: false, error: "You're not a member of this group." };

    const msg = await prisma.groupMessage.create({
      data: { groupId: data.groupId, senderId: me.id, body: data.body },
      select: { id: true },
    });
    // the sender has by definition read up to their own newest message
    await prisma.chatGroupMember.update({
      where: { groupId_userId: { groupId: data.groupId, userId: me.id } },
      data: { lastReadAt: new Date() },
    });
    return { ok: true, data: { id: msg.id } };
  });
}

/** Record a group attachment after the browser has uploaded it to storage. */
export async function confirmGroupAttachment(input: {
  groupId: string;
  key: string;
  fileName: string;
  fileType: string;
  caption?: string;
}): Promise<ActionResult<GroupChatMessage>> {
  return run(async () => {
    const me = await requireUser();
    const data = confirmSchema.parse(input);
    const group = await requireMembership(data.groupId, me.id);
    if (!group) return { ok: false, error: "You're not a member of this group." };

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

    const msg = await prisma.groupMessage.create({
      data: {
        groupId: data.groupId,
        senderId: me.id,
        body: data.caption,
        fileKey: data.key,
        fileName: data.fileName,
        fileType: data.fileType,
        fileSize: size,
      },
      select: { id: true, createdAt: true },
    });
    await prisma.chatGroupMember.update({
      where: { groupId_userId: { groupId: data.groupId, userId: me.id } },
      data: { lastReadAt: new Date() },
    });

    return {
      ok: true,
      data: {
        id: msg.id,
        body: data.caption ?? "",
        senderId: me.id,
        mine: true,
        senderName: me.name || me.email,
        senderColor: me.color,
        senderImage: me.image ?? null,
        createdAt: msg.createdAt.toISOString(),
        file: { name: data.fileName, type: data.fileType, size },
      },
    };
  });
}

/** Load a group's members + ownership (for the manage panel). */
export async function fetchGroupDetail(groupId: string): Promise<ActionResult<GroupDetail | null>> {
  return run(async () => {
    const me = await requireUser();
    const detail = await getGroupDetail(me.id, groupId);
    return { ok: true, data: detail };
  });
}

/** Mark a group read up to now (clears its unread badge for this user). */
export async function markGroupRead(groupId: string): Promise<ActionResult> {
  return run(async () => {
    const me = await requireUser();
    await prisma.chatGroupMember.updateMany({
      where: { groupId, userId: me.id },
      data: { lastReadAt: new Date() },
    });
    return { ok: true };
  });
}
