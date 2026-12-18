import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getConversations, getThread, markThreadRead, getUnreadCount } from "@/lib/queries/messages";
import { getGroupsForUser, getGroupThread, getGroupUnreadTotal } from "@/lib/queries/groups";
import { isTyping } from "@/lib/server/typing";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Polling endpoint for the chat (private 1:1 + group chats).
 *   GET /api/messages              -> { unread, conversations, groups }
 *   GET /api/messages?with=<id>    -> + thread, typing   (marks that DM read)
 *   GET /api/messages?group=<id>   -> + groupThread      (marks that group read)
 * `unread` is the combined DM + group unread total (for the navbar badge).
 */
export async function GET(req: Request) {
  const session = await auth();
  const me = session?.user?.id;
  if (!me) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const url = new URL(req.url);
  const withId = url.searchParams.get("with");
  const groupId = url.searchParams.get("group");

  if (withId) {
    await markThreadRead(me, withId);
    const [thread, conversations, groups, dmUnread, groupUnread, typing] = await Promise.all([
      getThread(me, withId),
      getConversations(me),
      getGroupsForUser(me),
      getUnreadCount(me),
      getGroupUnreadTotal(me),
      isTyping(withId, me),
    ]);
    return NextResponse.json({ unread: dmUnread + groupUnread, conversations, groups, thread, typing });
  }

  if (groupId) {
    await prisma.chatGroupMember
      .updateMany({ where: { groupId, userId: me }, data: { lastReadAt: new Date() } })
      .catch(() => {});
    const [groupThread, conversations, groups, dmUnread, groupUnread] = await Promise.all([
      getGroupThread(me, groupId),
      getConversations(me),
      getGroupsForUser(me),
      getUnreadCount(me),
      getGroupUnreadTotal(me),
    ]);
    return NextResponse.json({ unread: dmUnread + groupUnread, conversations, groups, groupThread });
  }

  const [conversations, groups, dmUnread, groupUnread] = await Promise.all([
    getConversations(me),
    getGroupsForUser(me),
    getUnreadCount(me),
    getGroupUnreadTotal(me),
  ]);
  return NextResponse.json({ unread: dmUnread + groupUnread, conversations, groups });
}
