import { prisma } from "@/lib/db";
import { listHistory, listRecent, getMessage, getCurrentHistoryId } from "@/lib/google/gmail";
import { sanitize } from "@/lib/sanitize";
import { GoogleNotConnectedError } from "@/lib/google/auth";
import type { Prisma } from "@prisma/client";

/**
 * Sync inbound/outbound Gmail for a user into the matching leads' chatter.
 * Returns the number of messages stored.
 */
export async function syncGmailForUser(userId: string): Promise<number> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.gmailConnected) return 0;

  let messageIds: string[] = [];
  let newHistoryId: string | null = null;

  try {
    if (user.gmailHistoryId) {
      const res = await listHistory(userId, user.gmailHistoryId);
      if (res.needFallback) {
        const fb = await listRecent(userId, "newer_than:2d");
        messageIds = fb.messageIds;
        newHistoryId = fb.historyId;
      } else {
        messageIds = res.messageIds;
        newHistoryId = res.newHistoryId;
      }
    } else {
      const fb = await listRecent(userId, "newer_than:2d");
      messageIds = fb.messageIds;
      newHistoryId = fb.historyId;
    }
  } catch (err) {
    if (err instanceof GoogleNotConnectedError) return 0;
    throw err;
  }

  if (!newHistoryId) newHistoryId = await getCurrentHistoryId(userId).catch(() => null);

  let stored = 0;
  for (const id of messageIds) {
    const existing = await prisma.message.findFirst({ where: { gmailMessageId: id } });
    if (existing) continue;

    let msg;
    try {
      msg = await getMessage(userId, id);
    } catch {
      continue;
    }

    // match a lead by any participant email or by known threadId
    const emails = new Set<string>([msg.from, ...msg.to, ...msg.cc].filter(Boolean).map((e) => e.toLowerCase()));
    const orEmail: Prisma.LeadWhereInput[] = [...emails].map((e) => ({
      email: { equals: e, mode: "insensitive" as const },
    }));

    let leadId: string | null = null;
    if (orEmail.length) {
      const lead = await prisma.lead.findFirst({ where: { OR: orEmail }, select: { id: true } });
      leadId = lead?.id ?? null;
    }
    if (!leadId) {
      const threadMsg = await prisma.message.findFirst({
        where: { gmailThreadId: msg.threadId },
        select: { leadId: true },
      });
      leadId = threadMsg?.leadId ?? null;
    }
    if (!leadId) continue;

    const isOutbound = msg.labelIds.includes("SENT");
    await prisma.message.create({
      data: {
        leadId,
        authorId: isOutbound ? userId : null,
        type: isOutbound ? "EMAIL_OUT" : "EMAIL_IN",
        subject: msg.subject,
        body: sanitize(msg.html),
        fromEmail: msg.from,
        toEmails: msg.to,
        ccEmails: msg.cc,
        gmailMessageId: msg.id,
        gmailThreadId: msg.threadId,
        attachments: msg.attachments as unknown as Prisma.InputJsonValue,
        createdAt: msg.date,
      },
    });
    stored++;
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(newHistoryId ? { gmailHistoryId: newHistoryId } : {}),
      lastGmailSyncAt: new Date(),
    },
  });

  return stored;
}
