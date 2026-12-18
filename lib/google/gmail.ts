import { google, gmail_v1 } from "googleapis";
import { withGoogle } from "./auth";

function base64url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export type SendEmailInput = {
  to: string[];
  cc?: string[];
  subject: string;
  html: string;
  fromName?: string;
  fromEmail: string;
  threadId?: string;
  inReplyTo?: string; // Message-ID header to reply to
  references?: string;
};

export type SendEmailResult = {
  messageId: string;
  threadId: string;
};

/** Build an RFC 2822 MIME message and send via the user's Gmail. */
export async function sendEmail(
  userId: string,
  input: SendEmailInput
): Promise<SendEmailResult> {
  return withGoogle(userId, async (auth) => {
    const gmail = google.gmail({ version: "v1", auth });

    const from = input.fromName
      ? `${input.fromName} <${input.fromEmail}>`
      : input.fromEmail;

    const headers = [
      `From: ${from}`,
      `To: ${input.to.join(", ")}`,
      ...(input.cc && input.cc.length ? [`Cc: ${input.cc.join(", ")}`] : []),
      `Subject: ${encodeHeader(input.subject)}`,
      "MIME-Version: 1.0",
      'Content-Type: text/html; charset="UTF-8"',
      "Content-Transfer-Encoding: 7bit",
      ...(input.inReplyTo ? [`In-Reply-To: ${input.inReplyTo}`] : []),
      ...(input.references ? [`References: ${input.references}`] : []),
    ];

    const raw = base64url(headers.join("\r\n") + "\r\n\r\n" + input.html);

    const res = await gmail.users.messages.send({
      userId: "me",
      requestBody: {
        raw,
        ...(input.threadId ? { threadId: input.threadId } : {}),
      },
    });

    return {
      messageId: res.data.id as string,
      threadId: res.data.threadId as string,
    };
  });
}

function encodeHeader(value: string): string {
  // RFC 2047 encode non-ASCII subjects
  // eslint-disable-next-line no-control-regex
  if (/^[\x00-\x7F]*$/.test(value)) return value;
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

export type ParsedMessage = {
  id: string;
  threadId: string;
  from: string;
  to: string[];
  cc: string[];
  subject: string;
  date: Date;
  html: string;
  snippet: string;
  labelIds: string[];
  attachments: { filename: string; mimeType: string; attachmentId: string; size: number }[];
  messageIdHeader?: string;
};

function header(headers: gmail_v1.Schema$MessagePartHeader[] | undefined, name: string): string {
  const h = headers?.find((x) => x.name?.toLowerCase() === name.toLowerCase());
  return h?.value || "";
}

function splitAddrs(value: string): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((s) => {
      const m = s.match(/<(.+?)>/);
      return (m ? m[1] : s).trim().toLowerCase();
    })
    .filter(Boolean);
}

function decodePart(data?: string | null): string {
  if (!data) return "";
  return Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
}

function extractBody(payload: gmail_v1.Schema$MessagePart | undefined): {
  html: string;
  attachments: ParsedMessage["attachments"];
} {
  let html = "";
  let text = "";
  const attachments: ParsedMessage["attachments"] = [];

  function walk(part?: gmail_v1.Schema$MessagePart) {
    if (!part) return;
    const mime = part.mimeType || "";
    if (part.filename && part.body?.attachmentId) {
      attachments.push({
        filename: part.filename,
        mimeType: mime,
        attachmentId: part.body.attachmentId,
        size: part.body.size || 0,
      });
    }
    if (mime === "text/html" && part.body?.data) html += decodePart(part.body.data);
    else if (mime === "text/plain" && part.body?.data) text += decodePart(part.body.data);
    (part.parts || []).forEach(walk);
  }
  walk(payload);

  if (!html && text) {
    html = `<pre style="white-space:pre-wrap;font-family:inherit">${text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")}</pre>`;
  }
  return { html, attachments };
}

export async function getMessage(userId: string, messageId: string): Promise<ParsedMessage> {
  return withGoogle(userId, async (auth) => {
    const gmail = google.gmail({ version: "v1", auth });
    const res = await gmail.users.messages.get({
      userId: "me",
      id: messageId,
      format: "full",
    });
    const m = res.data;
    const headers = m.payload?.headers;
    const { html, attachments } = extractBody(m.payload);
    return {
      id: m.id as string,
      threadId: m.threadId as string,
      from: splitAddrs(header(headers, "From"))[0] || "",
      to: splitAddrs(header(headers, "To")),
      cc: splitAddrs(header(headers, "Cc")),
      subject: header(headers, "Subject"),
      date: new Date(parseInt(m.internalDate || "0", 10) || Date.now()),
      html,
      snippet: m.snippet || "",
      labelIds: m.labelIds || [],
      attachments,
      messageIdHeader: header(headers, "Message-ID"),
    };
  });
}

/** List message ids changed since historyId. Returns ids + newHistoryId + needFallback. */
export async function listHistory(
  userId: string,
  startHistoryId: string
): Promise<{ messageIds: string[]; newHistoryId: string | null; needFallback: boolean }> {
  return withGoogle(userId, async (auth) => {
    const gmail = google.gmail({ version: "v1", auth });
    const ids = new Set<string>();
    let pageToken: string | undefined;
    let newHistoryId: string | null = null;

    try {
      do {
        const res = await gmail.users.history.list({
          userId: "me",
          startHistoryId,
          historyTypes: ["messageAdded"],
          ...(pageToken ? { pageToken } : {}),
        });
        for (const h of res.data.history || []) {
          for (const ma of h.messagesAdded || []) {
            if (ma.message?.id) ids.add(ma.message.id);
          }
        }
        pageToken = res.data.nextPageToken || undefined;
        if (res.data.historyId) newHistoryId = res.data.historyId;
      } while (pageToken);
    } catch (err: unknown) {
      const e = err as { code?: number };
      if (e.code === 404) return { messageIds: [], newHistoryId: null, needFallback: true };
      throw err;
    }
    return { messageIds: [...ids], newHistoryId, needFallback: false };
  });
}

/** First-run fallback: messages from the last N days. */
export async function listRecent(
  userId: string,
  query = "newer_than:2d"
): Promise<{ messageIds: string[]; historyId: string | null }> {
  return withGoogle(userId, async (auth) => {
    const gmail = google.gmail({ version: "v1", auth });
    const res = await gmail.users.messages.list({ userId: "me", q: query, maxResults: 100 });
    const ids = (res.data.messages || []).map((m) => m.id as string);
    const profile = await gmail.users.getProfile({ userId: "me" });
    return { messageIds: ids, historyId: profile.data.historyId || null };
  });
}

export async function getAttachment(
  userId: string,
  messageId: string,
  attachmentId: string
): Promise<Buffer> {
  return withGoogle(userId, async (auth) => {
    const gmail = google.gmail({ version: "v1", auth });
    const res = await gmail.users.messages.attachments.get({
      userId: "me",
      messageId,
      id: attachmentId,
    });
    const data = res.data.data || "";
    return Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  });
}

export async function getCurrentHistoryId(userId: string): Promise<string | null> {
  return withGoogle(userId, async (auth) => {
    const gmail = google.gmail({ version: "v1", auth });
    const profile = await gmail.users.getProfile({ userId: "me" });
    return profile.data.historyId || null;
  });
}
