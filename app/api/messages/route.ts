import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getConversations, getThread, markThreadRead, getUnreadCount } from "@/lib/queries/messages";
import { isTyping } from "@/lib/server/typing";

export const dynamic = "force-dynamic";

/**
 * Polling endpoint for the private chat.
 *   GET /api/messages              -> { unread, conversations }
 *   GET /api/messages?with=<id>    -> { unread, conversations, thread }  (marks that thread read)
 */
export async function GET(req: Request) {
  const session = await auth();
  const me = session?.user?.id;
  if (!me) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const withId = new URL(req.url).searchParams.get("with");

  if (withId) {
    await markThreadRead(me, withId);
    const [thread, conversations, unread, typing] = await Promise.all([
      getThread(me, withId),
      getConversations(me),
      getUnreadCount(me),
      isTyping(withId, me),
    ]);
    return NextResponse.json({ unread, conversations, thread, typing });
  }

  const [conversations, unread] = await Promise.all([getConversations(me), getUnreadCount(me)]);
  return NextResponse.json({ unread, conversations });
}
