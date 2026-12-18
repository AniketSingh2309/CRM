import { prisma } from "@/lib/db";
import { canBroadcast } from "@/lib/roles";
import type { SessionUser } from "@/lib/rbac";

export type BroadcastGroup = {
  id: string; // "team:<teamId>"
  label: string;
  memberCount: number; // other members who would receive the message
};

/**
 * Teams the user may send a combined (broadcast) message to.
 *   CEO            -> every team (new teams appear automatically)
 *   COO / TEAM_LEAD -> their own team only
 */
export async function getBroadcastGroups(user: SessionUser): Promise<BroadcastGroup[]> {
  if (!canBroadcast(user.role)) return [];

  if (user.role === "CEO") {
    const teams = await prisma.team.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, _count: { select: { members: true } } },
    });
    return teams
      .filter((t) => t._count.members > 0)
      .map((t) => ({ id: `team:${t.id}`, label: t.name, memberCount: t._count.members }));
  }

  // COO & Team Lead: only their own team.
  if (!user.teamId) return [];
  const team = await prisma.team.findUnique({
    where: { id: user.teamId },
    select: { id: true, name: true, _count: { select: { members: true } } },
  });
  if (!team) return [];
  const others = Math.max(0, team._count.members - 1); // exclude self
  if (others === 0) return [];
  const label = user.role === "TEAM_LEAD" ? `My team · ${team.name}` : team.name;
  return [{ id: `team:${team.id}`, label, memberCount: others }];
}
