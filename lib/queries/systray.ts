import { prisma } from "@/lib/db";
import { activityState } from "@/lib/ist";
import type { ActivityType } from "@prisma/client";

export type SystrayActivity = {
  id: string;
  leadId: string;
  leadName: string;
  type: ActivityType;
  summary: string;
  dueDate: string;
  state: "overdue" | "today" | "planned";
};

export async function getSystrayActivities(userId: string) {
  const rows = await prisma.activity.findMany({
    where: { assignedToId: userId, doneAt: null },
    include: { lead: { select: { name: true, institutionName: true } } },
    orderBy: { dueDate: "asc" },
    take: 50,
  });

  const items: SystrayActivity[] = rows
    .map((a) => ({
      id: a.id,
      leadId: a.leadId,
      leadName: a.lead.name || a.lead.institutionName,
      type: a.type,
      summary: a.summary,
      dueDate: a.dueDate.toISOString(),
      state: activityState(a.dueDate) as "overdue" | "today" | "planned",
    }))
    .filter((a) => a.state !== ("none" as never));

  const badge = items.filter((i) => i.state === "overdue" || i.state === "today").length;
  return { items, badge };
}
