import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import type { ResolvedScope } from "@/lib/rbac";

export type PeriodKey = "daily" | "weekly" | "monthly" | "yearly";

/** User filter for a resolved scope. */
function userWhere(scope: ResolvedScope): Prisma.UserWhereInput {
  return scope.all ? {} : { id: { in: scope.userIds } };
}
/** Lead salesperson filter for a resolved scope. */
function leadOwnWhere(scope: ResolvedScope): Prisma.LeadWhereInput {
  return scope.all ? {} : { salespersonId: { in: scope.userIds } };
}

export type WonLostCell = { won: number; lost: number };
export type PersonStats = {
  userId: string;
  name: string;
  periods: Record<PeriodKey, WonLostCell>;
};
export type TeamStats = {
  totals: Record<PeriodKey, WonLostCell>;
  people: PersonStats[];
  rangeStart: string; // ISO (start of year) — for reference
};

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}
function startOfWeek() {
  const d = startOfToday();
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - dow);
  return d;
}
function startOfMonth() {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), 1);
}
function startOfYear() {
  return new Date(new Date().getFullYear(), 0, 1);
}

const BOUNDS: Record<PeriodKey, Date> = {
  daily: startOfToday(),
  weekly: startOfWeek(),
  monthly: startOfMonth(),
  yearly: startOfYear(),
};
const PERIODS: PeriodKey[] = ["daily", "weekly", "monthly", "yearly"];

export async function getTeamStats(scope: ResolvedScope = { all: true }): Promise<TeamStats> {
  const yearStart = startOfYear();

  const [users, leads] = await Promise.all([
    prisma.user.findMany({ where: userWhere(scope), orderBy: { name: "asc" }, select: { id: true, name: true, email: true } }),
    prisma.lead.findMany({
      where: { AND: [{ OR: [{ wonAt: { gte: yearStart } }, { lostAt: { gte: yearStart } }] }, leadOwnWhere(scope)] },
      select: { salespersonId: true, wonAt: true, lostAt: true },
    }),
  ]);

  const emptyCell = (): WonLostCell => ({ won: 0, lost: 0 });
  const emptyPeriods = (): Record<PeriodKey, WonLostCell> => ({
    daily: emptyCell(), weekly: emptyCell(), monthly: emptyCell(), yearly: emptyCell(),
  });

  const totals = emptyPeriods();
  const byUser = new Map<string, PersonStats>();
  for (const u of users) {
    byUser.set(u.id, { userId: u.id, name: u.name || u.email, periods: emptyPeriods() });
  }
  const unassigned: PersonStats = { userId: "none", name: "Unassigned", periods: emptyPeriods() };

  for (const l of leads) {
    const person = (l.salespersonId && byUser.get(l.salespersonId)) || unassigned;
    for (const p of PERIODS) {
      const bound = BOUNDS[p];
      if (l.wonAt && l.wonAt >= bound) {
        person.periods[p].won++;
        totals[p].won++;
      }
      if (l.lostAt && l.lostAt >= bound) {
        person.periods[p].lost++;
        totals[p].lost++;
      }
    }
  }

  const people = [...byUser.values()];
  if (unassigned.periods.yearly.won + unassigned.periods.yearly.lost > 0) people.push(unassigned);

  return { totals, people, rangeStart: yearStart.toISOString() };
}

// ---- detailed per-salesperson lead lists (manager drill-down) ----

export type TeamLead = {
  id: string;
  name: string;
  institutionName: string;
  stageName: string;
  expectedRevenue: number;
  status: "won" | "lost" | "active";
  city: string | null;
  phone: string | null;
  priority: number;
  createdAt: string;
  lastActivityAt: string | null;
};

export type PersonLeads = {
  userId: string;
  name: string;
  email: string;
  role: string;
  total: number;
  activeCount: number;
  wonCount: number;
  lostCount: number;
  totalValue: number;
  stageCounts: { stage: string; count: number }[];
  leads: TeamLead[];
};

export async function getTeamLeads(scope: ResolvedScope = { all: true }): Promise<PersonLeads[]> {
  const [users, leads] = await Promise.all([
    prisma.user.findMany({ where: userWhere(scope), orderBy: { role: "asc" }, select: { id: true, name: true, email: true, role: true } }),
    prisma.lead.findMany({
      where: leadOwnWhere(scope),
      orderBy: [{ updatedAt: "desc" }],
      select: {
        id: true, name: true, institutionName: true, salespersonId: true,
        expectedRevenue: true, wonAt: true, lostAt: true, city: true, phone: true,
        priority: true, createdAt: true, lastActivityAt: true,
        stage: { select: { name: true } },
      },
    }),
  ]);

  const mk = (id: string, name: string, email: string, role: string): PersonLeads => ({
    userId: id, name, email, role, total: 0, activeCount: 0, wonCount: 0, lostCount: 0,
    totalValue: 0, stageCounts: [], leads: [],
  });

  const map = new Map<string, PersonLeads>();
  for (const u of users) map.set(u.id, mk(u.id, u.name || u.email, u.email, u.role));
  const unassigned = mk("none", "Unassigned", "", "—");

  const stageTally = new Map<string, Map<string, number>>();

  for (const l of leads) {
    const owner = (l.salespersonId && map.get(l.salespersonId)) || unassigned;
    const status: TeamLead["status"] = l.wonAt ? "won" : l.lostAt ? "lost" : "active";
    owner.total++;
    owner.totalValue += Number(l.expectedRevenue);
    if (status === "won") owner.wonCount++;
    else if (status === "lost") owner.lostCount++;
    else owner.activeCount++;

    const tally = stageTally.get(owner.userId) || stageTally.set(owner.userId, new Map()).get(owner.userId)!;
    tally.set(l.stage.name, (tally.get(l.stage.name) || 0) + 1);

    owner.leads.push({
      id: l.id,
      name: l.name || l.institutionName,
      institutionName: l.institutionName,
      stageName: l.stage.name,
      expectedRevenue: Number(l.expectedRevenue),
      status,
      city: l.city,
      phone: l.phone,
      priority: l.priority,
      createdAt: l.createdAt.toISOString(),
      lastActivityAt: l.lastActivityAt ? l.lastActivityAt.toISOString() : null,
    });
  }

  const result = [...map.values()];
  if (unassigned.total > 0) result.push(unassigned);
  for (const p of result) {
    const tally = stageTally.get(p.userId);
    p.stageCounts = tally ? [...tally.entries()].map(([stage, count]) => ({ stage, count })).sort((a, b) => b.count - a.count) : [];
  }
  // front-line sellers first (TEAM), then others, biggest book first
  return result.sort((a, b) => (a.role === b.role ? b.total - a.total : a.role === "TEAM" ? -1 : 1));
}
