import { redirect } from "next/navigation";
import { getCurrentUser, canManageUsers } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { UsersClient } from "@/components/settings/UsersClient";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const me = (await getCurrentUser())!;
  if (!canManageUsers(me.role)) redirect("/settings/integrations");
  const [users, teams] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
      select: {
        id: true, name: true, email: true, image: true, role: true, color: true, teamId: true,
        gmailConnected: true, calendarConnected: true,
      },
    }),
    prisma.team.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, color: true, targetRevenue: true, _count: { select: { members: true } } },
    }),
  ]);

  return (
    <UsersClient
      users={users}
      teams={teams.map((t) => ({ id: t.id, name: t.name, color: t.color, targetRevenue: Number(t.targetRevenue), members: t._count.members }))}
      canManage={canManageUsers(me.role)}
      meId={me.id}
    />
  );
}
