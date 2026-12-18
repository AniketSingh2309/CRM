"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/rbac";
import { run, type ActionResult } from "@/lib/actionResult";
import { sanitize } from "@/lib/sanitize";
import { sendChatterEmail, GoogleNotConnectedError } from "@/lib/services/email";

export async function postNote(leadId: string, html: string): Promise<ActionResult> {
  return run(async () => {
    const user = await requireUser();
    const body = sanitize(html);
    if (!body.trim()) return { ok: false, error: "Note is empty." };
    await prisma.message.create({
      data: { leadId, authorId: user.id, type: "NOTE", body },
    });
    await prisma.lead.update({ where: { id: leadId }, data: { lastActivityAt: new Date() } });
    revalidatePath(`/crm/leads/${leadId}`);
    return { ok: true };
  });
}

const emailSchema = z.object({
  leadId: z.string(),
  to: z.array(z.string().email()).min(1, "At least one recipient"),
  cc: z.array(z.string().email()).optional(),
  subject: z.string().min(1, "Subject is required"),
  html: z.string().min(1),
  inReplyToMessageId: z.string().optional(),
});

export async function sendEmail(input: unknown): Promise<ActionResult> {
  return run(async () => {
    const user = await requireUser();
    const data = emailSchema.parse(input);
    try {
      await sendChatterEmail({
        leadId: data.leadId,
        authorId: user.id,
        authorEmail: user.email,
        authorName: user.name,
        to: data.to,
        cc: data.cc,
        subject: data.subject,
        html: data.html,
        inReplyToMessageId: data.inReplyToMessageId,
      });
      await prisma.lead.update({ where: { id: data.leadId }, data: { lastActivityAt: new Date() } });
      revalidatePath(`/crm/leads/${data.leadId}`);
      return { ok: true };
    } catch (err) {
      if (err instanceof GoogleNotConnectedError) {
        return { ok: false, error: "Gmail is not connected. Reconnect in Settings → My Integrations.", code: "GOOGLE" };
      }
      throw err;
    }
  });
}

export async function toggleFollower(leadId: string): Promise<ActionResult<{ following: boolean }>> {
  return run<{ following: boolean }>(async () => {
    const user = await requireUser();
    const existing = await prisma.follower.findUnique({
      where: { leadId_userId: { leadId, userId: user.id } },
    });
    if (existing) {
      await prisma.follower.delete({ where: { id: existing.id } });
      revalidatePath(`/crm/leads/${leadId}`);
      return { ok: true, data: { following: false } };
    }
    await prisma.follower.create({ data: { leadId, userId: user.id } });
    revalidatePath(`/crm/leads/${leadId}`);
    return { ok: true, data: { following: true } };
  });
}
