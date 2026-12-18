import { redirect } from "next/navigation";
import { getCurrentUser, resolveScope, hasExecPortal } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { parseSearchParams } from "@/lib/leads/search";
import { getStagesLite, getSalespeople, getSavedFilters } from "@/lib/queries/meta";
import { listBusyEvents } from "@/lib/google/calendar";
import { ViewShell } from "@/components/crm/ViewShell";
import { CalendarView, type CalEvent } from "@/components/crm/calendar/CalendarView";

export const dynamic = "force-dynamic";

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const user = (await getCurrentUser())!;
  if (hasExecPortal(user.role)) redirect("/crm/team");
  const state = parseSearchParams(searchParams);
  const scope = await resolveScope(user);
  const leadScope = scope.all ? {} : { salespersonId: { in: scope.userIds } };

  const rangeStart = new Date(Date.now() - 14 * 86400000);
  const rangeEnd = new Date(Date.now() + 60 * 86400000);

  const [meetings, activities, stages, salespeople, savedFilters, leads] = await Promise.all([
    prisma.meeting.findMany({
      where: {
        status: { not: "CANCELLED" },
        start: { gte: rangeStart, lte: rangeEnd },
        ...(scope.all ? {} : { lead: { salespersonId: { in: scope.userIds } } }),
      },
      include: { lead: { select: { name: true } } },
    }),
    prisma.activity.findMany({
      where: { doneAt: null, assignedToId: user.id, dueDate: { gte: rangeStart, lte: rangeEnd } },
      include: { lead: { select: { name: true } } },
    }),
    getStagesLite(),
    getSalespeople(),
    getSavedFilters(user.id),
    prisma.lead.findMany({
      where: { active: true, ...leadScope },
      select: { id: true, name: true, institutionName: true, email: true },
      orderBy: { updatedAt: "desc" },
      take: 500,
    }),
  ]);

  const events: CalEvent[] = [
    ...meetings.map((m) => ({
      id: `m-${m.id}`,
      title: m.title,
      start: m.start.toISOString(),
      end: m.end.toISOString(),
      kind: "meeting" as const,
      leadId: m.leadId,
      meetLink: m.meetLink,
    })),
    ...activities.map((a) => ({
      id: `a-${a.id}`,
      title: `${a.type.replace("_", " ")}: ${a.summary}`,
      start: a.dueDate.toISOString(),
      end: new Date(a.dueDate.getTime() + 30 * 60000).toISOString(),
      kind: "activity" as const,
      activityType: a.type,
      leadId: a.leadId,
    })),
  ];

  // Google busy overlay (grey, read-only) — best-effort.
  try {
    const busy = await listBusyEvents(user.id, rangeStart, rangeEnd);
    const linkedIds = new Set(meetings.map((m) => m.googleEventId).filter(Boolean));
    for (const b of busy) {
      if (linkedIds.has(b.id)) continue; // avoid double-rendering CRM meetings
      events.push({ id: `g-${b.id}`, title: b.summary, start: b.start, end: b.end, kind: "busy" });
    }
  } catch {
    // not connected / token issue — skip overlay silently
  }

  return (
    <ViewShell
      breadcrumb="Calendar"
      state={state}
      currentView="calendar"
      total={meetings.length}
      savedFilters={savedFilters}
      stages={stages}
      salespeople={salespeople}
    >
      <CalendarView events={events} leads={leads} />
    </ViewShell>
  );
}
