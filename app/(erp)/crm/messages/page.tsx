import { getCurrentUser } from "@/lib/rbac";
import { getConversations } from "@/lib/queries/messages";
import { getBroadcastGroups } from "@/lib/queries/broadcast";
import { MessagesClient } from "@/components/messages/MessagesClient";

export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const user = (await getCurrentUser())!;
  const [conversations, broadcastGroups] = await Promise.all([
    getConversations(user.id),
    getBroadcastGroups(user),
  ]);
  return (
    <div className="h-full min-h-0">
      <MessagesClient
        meId={user.id}
        initialConversations={conversations}
        broadcastGroups={broadcastGroups}
      />
    </div>
  );
}
