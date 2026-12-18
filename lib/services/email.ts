import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/google/gmail";
import { sanitize } from "@/lib/sanitize";
import { GoogleNotConnectedError } from "@/lib/google/auth";
import type { Lead } from "@prisma/client";

export type SendChatterEmailArgs = {
  leadId: string;
  authorId: string;
  authorEmail: string;
  authorName?: string | null;
  to: string[];
  cc?: string[];
  subject: string;
  html: string;
  threadId?: string | null;
  inReplyToMessageId?: string | null; // our Message.id to thread onto
};

export async function sendChatterEmail(args: SendChatterEmailArgs) {
  const cleanHtml = sanitize(args.html);

  let inReplyTo: string | undefined;
  let references: string | undefined;
  let threadId = args.threadId || undefined;

  if (args.inReplyToMessageId) {
    const prev = await prisma.message.findUnique({ where: { id: args.inReplyToMessageId } });
    if (prev?.gmailThreadId) threadId = prev.gmailThreadId;
  }

  const res = await sendEmail(args.authorId, {
    to: args.to,
    cc: args.cc,
    subject: args.subject,
    html: cleanHtml,
    fromEmail: args.authorEmail,
    fromName: args.authorName || undefined,
    threadId,
    inReplyTo,
    references,
  });

  const msg = await prisma.message.create({
    data: {
      leadId: args.leadId,
      authorId: args.authorId,
      type: "EMAIL_OUT",
      subject: args.subject,
      body: cleanHtml,
      fromEmail: args.authorEmail,
      toEmails: args.to,
      ccEmails: args.cc || [],
      gmailMessageId: res.messageId,
      gmailThreadId: res.threadId,
    },
  });

  return msg;
}

export { GoogleNotConnectedError };

/** Render {{lead.field}} placeholders in a template string. */
export function renderTemplate(tpl: string, lead: Lead, extra: Record<string, string> = {}): string {
  return tpl.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_m, path: string) => {
    const [root, key] = path.split(".");
    if (root === "lead" && key) {
      const v = (lead as unknown as Record<string, unknown>)[key];
      return v == null ? "" : String(v);
    }
    if (extra[path] != null) return extra[path];
    return "";
  });
}
