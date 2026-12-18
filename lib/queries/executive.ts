import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import type { ResolvedScope } from "@/lib/rbac";
import { periodStart, type ExecPeriod } from "@/lib/periods";

export type { ExecPeriod } from "@/lib/periods";
export { EXEC_PERIODS, isExecPeriod, periodStart } from "@/lib/periods";

export type ExecPerson = {
  userId: string;
  teamId: string | null;
  name: string;
  email: string;
  role: string;
  color: number;
  newLeads: number;
  calls: number;
  meetings: number;
  won: number;
  wonValue: number;
  lost: number;
  activeValue: number; // current open pipeline (snapshot)
  activeCount: number;
};

/** Per-office rollup, used by the CEO "office vs office" comparison. */
export type OfficeStat = {
  teamId: string;
  name: string;
  color: number;
  members: number;
  newLeads: number;
  won: number;
  wonValue: number;
  lost: number;
  calls: number;
  activeValue: number;
  activeCount: number;
  winRate: number;
  targetRevenue: number; // annual target (₹)
  targetForPeriod: number; // annual target prorated to this period
};

export type RevenuePoint = { month: string; value: number };

export type Targets = {
  annualTarget: number;
  periodTarget: number;
  actual: number;
};

/** Fraction of the annual target that falls in the given period. */
function periodTargetFactor(period: ExecPeriod): number {
  switch (period) {
    case "daily": return 1 / 365;
    case "weekly": return 1 / 52;
    case "monthly": return 1 / 12;
    case "quarterly": return 1 / 4;
    case "yearly": return 1;
  }
}

export type ExecDashboard = {
  period: ExecPeriod;
  rangeStartISO: string;
  kpis: {
    newLeads: number;
    won: number;
    wonValue: number;
    lost: number;
    calls: number;
    meetings: number;
    conversion: number; // % won of (won+lost) closed in the period
    activeValue: number; // total open pipeline (snapshot)
    activeCount: number;
  };
  people: ExecPerson[];
  byStage: { name: string; count: number; value: number }[];
  pipelineByPerson: { name: string; value: number }[];
  offices: OfficeStat[];
  revenueTrend: RevenuePoint[];
  revenueGrowthPct: number | null; // latest month vs the one before
  targets: Targets;
};

export async function getExecDashboard(
  scope: ResolvedScope = { all: true },
  period: ExecPeriod = "monthly"
): Promise<ExecDashboard> {
  const start = periodStart(period);

  const own: Prisma.LeadWhereInput = scope.all ? {} : { salespersonId: { in: scope.userIds } };
  const callOwn: Prisma.CallLogWhereInput = scope.all ? {} : { calledById: { in: scope.userIds } };
  const meetOwn: Prisma.MeetingWhereInput = scope.all ? {} : { lead: { salespersonId: { in: scope.userIds } } };

  // 12 months of won revenue for the trend (company-/scope-wide).
  const trendStart = new Date(start.getFullYear(), start.getMonth(), 1);
  const twelveMoAgo = new Date(trendStart.getFullYear(), trendStart.getMonth() - 11, 1);

  const [users, teams, created, won, lost, calls, meetings, active, trendWon] = await Promise.all([
    prisma.user.findMany({
      where: scope.all ? {} : { id: { in: scope.userIds } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true, role: true, color: true, teamId: true },
    }),
    prisma.team.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, color: true, targetRevenue: true } }),
    prisma.lead.findMany({ where: { createdAt: { gte: start }, ...own }, select: { salespersonId: true } }),
    prisma.lead.findMany({
      where: { wonAt: { gte: start }, ...own },
      select: { salespersonId: true, expectedRevenue: true },
    }),
    prisma.lead.findMany({ where: { lostAt: { gte: start }, ...own }, select: { salespersonId: true } }),
    prisma.callLog.findMany({ where: { calledAt: { gte: start }, ...callOwn }, select: { calledById: true } }),
    prisma.meeting.findMany({ where: { start: { gte: start }, ...meetOwn }, select: { lead: { select: { salespersonId: true } } } }),
    prisma.lead.findMany({
      where: { active: true, ...own },
      select: { salespersonId: true, expectedRevenue: true, stageId: true },
    }),
    prisma.lead.findMany({
      where: { wonAt: { gte: twelveMoAgo }, ...own },
      select: { wonAt: true, expectedRevenue: true },
    }),
  ]);

  const stages = await prisma.stage.findMany({ orderBy: { sequence: "asc" }, select: { id: true, name: true } });

  // per-person accumulator
  const mk = (id: string, teamId: string | null, name: string, email: string, role: string, color: number): ExecPerson => ({
    userId: id, teamId, name, email, role, color,
    newLeads: 0, calls: 0, meetings: 0, won: 0, wonValue: 0, lost: 0, activeValue: 0, activeCount: 0,
  });
  const people = new Map<string, ExecPerson>();
  for (const u of users) people.set(u.id, mk(u.id, u.teamId, u.name || u.email, u.email, u.role, u.color));
  const unassigned = mk("none", null, "Unassigned", "", "—", 0);
  const bump = (id: string | null | undefined, f: (p: ExecPerson) => void) => {
    const p = (id && people.get(id)) || unassigned;
    f(p);
  };

  for (const l of created) bump(l.salespersonId, (p) => p.newLeads++);
  for (const l of won) bump(l.salespersonId, (p) => { p.won++; p.wonValue += Number(l.expectedRevenue); });
  for (const l of lost) bump(l.salespersonId, (p) => p.lost++);
  for (const c of calls) bump(c.calledById, (p) => p.calls++);
  for (const m of meetings) bump(m.lead?.salespersonId ?? null, (p) => p.meetings++);
  for (const l of active) bump(l.salespersonId, (p) => { p.activeValue += Number(l.expectedRevenue); p.activeCount++; });

  // KPI totals
  const wonValue = won.reduce((s, l) => s + Number(l.expectedRevenue), 0);
  const activeValue = active.reduce((s, l) => s + Number(l.expectedRevenue), 0);
  const closed = won.length + lost.length;
  const conversion = closed > 0 ? Math.round((won.length / closed) * 100) : 0;

  // by stage (open snapshot)
  const stageMap = new Map<string, { value: number; count: number }>();
  for (const s of stages) stageMap.set(s.id, { value: 0, count: 0 });
  for (const l of active) {
    const e = stageMap.get(l.stageId);
    if (e) { e.value += Number(l.expectedRevenue); e.count++; }
  }
  const byStage = stages.map((s) => ({ name: s.name, ...stageMap.get(s.id)! }));

  // finalize people list — drop empty rows, keep anyone with any signal
  const list = [...people.values()].filter(
    (p) => p.newLeads || p.calls || p.meetings || p.won || p.lost || p.activeCount
  );
  if (unassigned.newLeads || unassigned.won || unassigned.lost || unassigned.activeCount || unassigned.calls) {
    list.push(unassigned);
  }
  // rank by current effort then book size
  list.sort((a, b) => b.won - a.won || b.calls - a.calls || b.activeValue - a.activeValue);

  const peopleArr = [...people.values()];
  const pipelineByPerson = peopleArr
    .filter((p) => p.activeValue > 0)
    .map((p) => ({ name: p.name, value: p.activeValue }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  // ---- office vs office rollup (CEO) ----
  const factor = periodTargetFactor(period);
  const offices: OfficeStat[] = teams
    .map((t) => {
      const members = peopleArr.filter((p) => p.teamId === t.id);
      const agg = members.reduce(
        (a, p) => {
          a.newLeads += p.newLeads; a.won += p.won; a.wonValue += p.wonValue;
          a.lost += p.lost; a.calls += p.calls; a.activeValue += p.activeValue; a.activeCount += p.activeCount;
          return a;
        },
        { newLeads: 0, won: 0, wonValue: 0, lost: 0, calls: 0, activeValue: 0, activeCount: 0 }
      );
      const closed = agg.won + agg.lost;
      const annual = Number(t.targetRevenue);
      return {
        teamId: t.id, name: t.name, color: t.color, members: members.length,
        ...agg,
        winRate: closed > 0 ? Math.round((agg.won / closed) * 100) : 0,
        targetRevenue: annual,
        targetForPeriod: Math.round(annual * factor),
      };
    })
    .sort((a, b) => b.wonValue - a.wonValue || b.won - a.won);

  // ---- 12-month won-revenue trend ----
  const trendBuckets = new Map<string, number>();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(trendStart.getFullYear(), trendStart.getMonth() - i, 1);
    trendBuckets.set(`${d.getFullYear()}-${d.getMonth()}`, 0);
  }
  for (const l of trendWon) {
    if (!l.wonAt) continue;
    const key = `${l.wonAt.getFullYear()}-${l.wonAt.getMonth()}`;
    if (trendBuckets.has(key)) trendBuckets.set(key, trendBuckets.get(key)! + Number(l.expectedRevenue));
  }
  const revenueTrend: RevenuePoint[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(trendStart.getFullYear(), trendStart.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const label = d.toLocaleString("en-US", { month: "short" }) + (d.getMonth() === 0 ? ` '${String(d.getFullYear()).slice(2)}` : "");
    revenueTrend.push({ month: label, value: trendBuckets.get(key) ?? 0 });
  }
  const lastV = revenueTrend[revenueTrend.length - 1]?.value ?? 0;
  const prevV = revenueTrend[revenueTrend.length - 2]?.value ?? 0;
  const revenueGrowthPct = prevV > 0 ? Math.round(((lastV - prevV) / prevV) * 100) : null;

  // ---- targets ----
  const annualTarget = teams.reduce((s, t) => s + Number(t.targetRevenue), 0);
  const targets: Targets = {
    annualTarget,
    periodTarget: Math.round(annualTarget * factor),
    actual: wonValue,
  };

  return {
    period,
    rangeStartISO: start.toISOString(),
    kpis: {
      newLeads: created.length,
      won: won.length,
      wonValue,
      lost: lost.length,
      calls: calls.length,
      meetings: meetings.length,
      conversion,
      activeValue,
      activeCount: active.length,
    },
    people: list,
    byStage,
    pipelineByPerson,
    offices,
    revenueTrend,
    revenueGrowthPct,
    targets,
  };
}
