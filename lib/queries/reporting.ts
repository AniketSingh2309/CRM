import { prisma } from "@/lib/db";
import { formatInTimeZone } from "date-fns-tz";
import { APP_TZ } from "@/lib/ist";
import type { ResolvedScope } from "@/lib/rbac";

export type ReportData = {
  kpis: {
    newThisWeek: number;
    callsThisWeek: number;
    meetingsScheduled: number;
    wonThisMonth: number;
    conversionRate: number;
  };
  byStage: { name: string; value: number; count: number }[];
  bySalesperson: { name: string; value: number; count: number }[];
  byType: { name: string; count: number }[];
  byMonth: { month: string; count: number; value: number }[];
  callsPerDay: { date: string; [user: string]: number | string }[];
  users: string[];
};

export async function getReportData(scope: ResolvedScope = { all: true }): Promise<ReportData> {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 86400000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const own = scope.all ? {} : { salespersonId: { in: scope.userIds } };
  const callOwn = scope.all ? {} : { calledById: { in: scope.userIds } };
  const meetOwn = scope.all ? {} : { lead: { salespersonId: { in: scope.userIds } } };

  const [stages, leads, users, calls, wonMonth, newWeek, callsWeek, meetingsUpcoming, wonTotal, lostTotal] =
    await Promise.all([
      prisma.stage.findMany({ orderBy: { sequence: "asc" } }),
      prisma.lead.findMany({
        where: { active: true, ...own },
        select: { stageId: true, salespersonId: true, institutionType: true, expectedRevenue: true, createdAt: true, salesperson: { select: { name: true, email: true } } },
      }),
      prisma.user.findMany({ select: { id: true, name: true, email: true } }),
      prisma.callLog.findMany({
        where: { calledAt: { gte: new Date(now.getTime() - 14 * 86400000) }, ...callOwn },
        select: { calledAt: true, calledById: true },
      }),
      prisma.lead.count({ where: { wonAt: { gte: monthStart }, ...own } }),
      prisma.lead.count({ where: { createdAt: { gte: weekAgo }, ...own } }),
      prisma.callLog.count({ where: { calledAt: { gte: weekAgo }, ...callOwn } }),
      prisma.meeting.count({ where: { status: "PLANNED", start: { gte: now }, ...meetOwn } }),
      prisma.lead.count({ where: { wonAt: { not: null }, ...own } }),
      prisma.lead.count({ where: { lostAt: { not: null }, ...own } }),
    ]);

  const stageName = (id: string) => stages.find((s) => s.id === id)?.name ?? "—";

  // by stage
  const byStageMap = new Map<string, { value: number; count: number }>();
  for (const s of stages) byStageMap.set(s.id, { value: 0, count: 0 });
  for (const l of leads) {
    const e = byStageMap.get(l.stageId);
    if (e) { e.value += Number(l.expectedRevenue); e.count++; }
  }
  const byStage = stages.map((s) => ({ name: s.name, ...byStageMap.get(s.id)! }));

  // by salesperson
  const bySalesMap = new Map<string, { name: string; value: number; count: number }>();
  for (const l of leads) {
    const key = l.salespersonId || "none";
    const name = l.salesperson?.name || l.salesperson?.email || "Unassigned";
    const e = bySalesMap.get(key) || { name, value: 0, count: 0 };
    e.value += Number(l.expectedRevenue);
    e.count++;
    bySalesMap.set(key, e);
  }
  const bySalesperson = [...bySalesMap.values()];

  // by type
  const byTypeMap = new Map<string, number>();
  for (const l of leads) byTypeMap.set(l.institutionType, (byTypeMap.get(l.institutionType) || 0) + 1);
  const byType = [...byTypeMap.entries()].map(([name, count]) => ({ name: name[0] + name.slice(1).toLowerCase(), count }));

  // by month (created)
  const byMonthMap = new Map<string, { count: number; value: number }>();
  for (const l of leads) {
    const m = formatInTimeZone(l.createdAt, APP_TZ, "yyyy-MM");
    const e = byMonthMap.get(m) || { count: 0, value: 0 };
    e.count++; e.value += Number(l.expectedRevenue);
    byMonthMap.set(m, e);
  }
  const byMonth = [...byMonthMap.entries()].sort().map(([month, v]) => ({ month, ...v }));

  // calls per user per day (14 days)
  const userName = (id: string | null) => {
    const u = users.find((x) => x.id === id);
    return u?.name || u?.email || "Unknown";
  };
  const dayMap = new Map<string, Record<string, number>>();
  for (let i = 13; i >= 0; i--) {
    const d = formatInTimeZone(new Date(now.getTime() - i * 86400000), APP_TZ, "dd MMM");
    dayMap.set(d, {});
  }
  for (const c of calls) {
    const d = formatInTimeZone(c.calledAt, APP_TZ, "dd MMM");
    const uname = userName(c.calledById);
    const row = dayMap.get(d);
    if (row) row[uname] = (row[uname] || 0) + 1;
  }
  const callsPerDay = [...dayMap.entries()].map(([date, counts]) => ({ date, ...counts }));
  const userLabels = users.map((u) => u.name || u.email);

  const closed = wonTotal + lostTotal;
  const conversionRate = closed > 0 ? Math.round((wonTotal / closed) * 100) : 0;

  return {
    kpis: { newThisWeek: newWeek, callsThisWeek: callsWeek, meetingsScheduled: meetingsUpcoming, wonThisMonth: wonMonth, conversionRate },
    byStage,
    bySalesperson,
    byType,
    byMonth,
    callsPerDay,
    users: userLabels,
  };
}
