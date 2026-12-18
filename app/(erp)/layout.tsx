import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/rbac";
import { getSystrayActivities } from "@/lib/queries/systray";
import { getUnreadCount } from "@/lib/queries/messages";
import { getGroupUnreadTotal } from "@/lib/queries/groups";
import { Navbar } from "@/components/shell/Navbar";
import { FxOverlay } from "@/components/fx/FxOverlay";

export default async function ErpLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [{ items, badge }, dmUnread, groupUnread] = await Promise.all([
    getSystrayActivities(user.id),
    getUnreadCount(user.id),
    getGroupUnreadTotal(user.id),
  ]);
  const unreadMessages = dmUnread + groupUnread;

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <Navbar
        user={{
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          color: user.color,
        }}
        activities={items}
        activityBadge={badge}
        unreadMessages={unreadMessages}
      />
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</main>
      <FxOverlay />
    </div>
  );
}
