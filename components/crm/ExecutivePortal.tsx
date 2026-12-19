import { TrendingUp, Trophy, ThumbsDown, Phone, CalendarDays, Target, Wallet, Building2 } from "lucide-react";
import { Hl } from "@/components/brand/Highlight";
import { Avatar } from "@/components/ui/avatar";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { PeriodTabs } from "@/components/crm/PeriodTabs";
import { ExecNewLeadButton } from "@/components/crm/ExecNewLeadButton";
import { PersonLeadsSection } from "@/components/crm/TeamStats";
import { formatINR, formatINRCompact, ODOO_COLORS } from "@/lib/utils";
import { EXEC_PERIODS } from "@/lib/periods";
import { ROLE_LABEL } from "@/lib/roles";
import type { ExecDashboard } from "@/lib/queries/executive";
import type { PersonLeads } from "@/lib/queries/team";
import type { Role } from "@prisma/client";

/**
 * The redesigned CEO/COO portal: a read-first activity dashboard driven by a
 * daily / weekly / monthly / quarterly / yearly period switch. No personal
 * pipeline — just the whole team's output, plus a quick "New lead" action.
 *
 * CEO view (isCeo) swaps the stage breakdown for executive widgets:
 * office-vs-office comparison, a 12-month revenue trend, and target progress.
 */
export function ExecutivePortal({
  dashboard,
  title,
  scopeLabel,
  isCeo,
  stages,
  salespeople,
  peopleLeads = [],
}: {
  dashboard: ExecDashboard;
  title: string;
  scopeLabel: string;
  isCeo: boolean;
  stages: { id: string; name: string }[];
  salespeople: { id: string; name: string | null; email: string }[];
  peopleLeads?: PersonLeads[];
}) {
  const { kpis, people, byStage, pipelineByPerson, offices, revenueTrend, revenueGrowthPct, targets } = dashboard;
  const periodMeta = EXEC_PERIODS.find((p) => p.key === dashboard.period)!;

  const tiles = [
    { label: "New leads", value: String(kpis.newLeads), Icon: TrendingUp, color: "#6366F1", tint: "#eef0ff" },
    { label: "Won", value: String(kpis.won), sub: formatINRCompact(kpis.wonValue), Icon: Trophy, color: "#10B981", tint: "#e4f8ee" },
    { label: "Lost", value: String(kpis.lost), Icon: ThumbsDown, color: "#EF4444", tint: "#fde8e8" },
    { label: "Calls", value: String(kpis.calls), Icon: Phone, color: "#0EA5E9", tint: "#e5f2fe" },
    { label: "Meetings", value: String(kpis.meetings), Icon: CalendarDays, color: "#EC4899", tint: "#fdecf5" },
    { label: "Conversion", value: `${kpis.conversion}%`, Icon: Target, color: "#F59E0B", tint: "#fef3dd" },
    { label: "Open pipeline", value: formatINRCompact(kpis.activeValue), sub: `${kpis.activeCount} leads`, Icon: Wallet, color: "#15367A", tint: "#e9eefb" },
  ];

  const maxPipe = Math.max(1, ...pipelineByPerson.map((s) => s.value));
  const maxStage = Math.max(1, ...byStage.map((s) => s.count));

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-gray-900">
            {title} <Hl>Overview</Hl>
          </h1>
          <p className="mt-0.5 text-sm font-medium text-gray-500">
            {scopeLabel} · {periodMeta.label} <span className="text-gray-400">({periodMeta.blurb})</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PeriodTabs current={dashboard.period} />
          <ExecNewLeadButton stages={stages} salespeople={salespeople} />
        </div>
      </div>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        {tiles.map((t) => (
          <div key={t.label} className="o-card flex items-center gap-3 p-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ background: t.tint, color: t.color }}>
              <t.Icon size={18} strokeWidth={2.3} />
            </span>
            <div className="min-w-0">
              <div className="font-display text-xl font-extrabold leading-none text-gray-900">{t.value}</div>
              <div className="truncate text-xs font-semibold text-gray-500">
                {t.label}
                {t.sub ? <span className="text-gray-400"> · {t.sub}</span> : null}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* CEO-only executive widgets */}
      {isCeo && <TargetCard targets={targets} periodLabel={periodMeta.label} />}
      {isCeo && <OfficeComparison offices={offices} />}

      {/* Charts row */}
      <div className="grid gap-4 lg:grid-cols-2">
        {isCeo ? (
          <RevenueTrend trend={revenueTrend} growth={revenueGrowthPct} />
        ) : null}

        <div className="o-card p-4">
          <div className="mb-3 font-display text-sm font-extrabold text-gray-700">Open pipeline by person</div>
          <div className="space-y-2.5">
            {pipelineByPerson.map((s) => (
              <div key={s.name} className="flex items-center gap-3">
                <div className="w-28 truncate text-sm font-medium text-gray-600">{s.name}</div>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-gray-100">
                  <div className="h-full rounded-full" style={{ width: `${(s.value / maxPipe) * 100}%`, background: "var(--o-brand-gradient)" }} />
                </div>
                <div className="w-20 text-right text-sm font-bold text-gray-800">{formatINRCompact(s.value)}</div>
              </div>
            ))}
            {pipelineByPerson.length === 0 && <div className="text-sm text-gray-400">No open pipeline yet.</div>}
          </div>
        </div>

        {/* Stage breakdown — COO only (CEO sees the revenue trend instead) */}
        {!isCeo && (
          <div className="o-card p-4">
            <div className="mb-3 font-display text-sm font-extrabold text-gray-700">Open leads by stage</div>
            <div className="space-y-2.5">
              {byStage.map((s) => (
                <div key={s.name} className="flex items-center gap-3">
                  <div className="w-28 truncate text-sm font-medium text-gray-600">{s.name}</div>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-gray-100">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${(s.count / maxStage) * 100}%` }} />
                  </div>
                  <div className="w-10 text-right text-sm font-bold text-gray-800">{s.count}</div>
                </div>
              ))}
              {byStage.length === 0 && <div className="text-sm text-gray-400">No stages configured.</div>}
            </div>
          </div>
        )}
      </div>

      {/* Per-person activity table (period-scoped) */}
      <div className="o-card overflow-hidden p-0">
        <div className="border-b border-[#e3eaf6] px-4 py-3">
          <div className="font-display text-sm font-extrabold text-gray-700">Team activity — {periodMeta.label.toLowerCase()}</div>
          <div className="text-xs font-medium text-gray-400">What each person did in this period. Open pipeline is a live snapshot.</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-base">
            <thead>
              <tr className="bg-[#e9eefb] text-left text-xs uppercase tracking-wide text-gray-500">
                <th className="px-4 py-3 font-display font-extrabold">Person</th>
                <th className="px-3 py-3 text-center font-display font-extrabold">New</th>
                <th className="px-3 py-3 text-center font-display font-extrabold">Calls</th>
                <th className="px-3 py-3 text-center font-display font-extrabold">Meetings</th>
                <th className="px-3 py-3 text-center font-display font-extrabold">Won</th>
                <th className="px-3 py-3 text-center font-display font-extrabold">Lost</th>
                <th className="px-3 py-3 text-right font-display font-extrabold">Open pipeline</th>
              </tr>
            </thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.userId} className="border-b border-[#e3eaf6] last:border-0 hover:bg-[#eef3fc]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {p.userId === "none" ? (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-200 text-xs font-bold text-gray-500">?</span>
                      ) : (
                        <Avatar name={p.name} email={p.email} color={p.color} size={24} />
                      )}
                      <span className="font-bold text-gray-900">{p.name}</span>
                      {p.role in ROLE_LABEL && <RoleBadge role={p.role as Role} size="xs" />}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-center font-semibold text-gray-700">{p.newLeads}</td>
                  <td className="px-3 py-3 text-center font-semibold text-gray-700">{p.calls}</td>
                  <td className="px-3 py-3 text-center font-semibold text-gray-700">{p.meetings}</td>
                  <td className="px-3 py-3 text-center">
                    <span className="o-pill bg-green-100 text-o-success">{p.won}</span>
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className="o-pill bg-red-100 text-o-danger">{p.lost}</span>
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-gray-700">{formatINR(p.activeValue)}</td>
                </tr>
              ))}
              {people.length === 0 && (
                <tr><td colSpan={7} className="py-14 text-center font-medium text-gray-400">No activity in this period yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Per-person lead books so CEO & COO can drill into team members' leads */}
      <PersonLeadsSection people={peopleLeads} />
    </div>
  );
}

/* ----------------------------- CEO widgets ----------------------------- */

function TargetCard({ targets, periodLabel }: { targets: ExecDashboard["targets"]; periodLabel: string }) {
  const { annualTarget, periodTarget, actual } = targets;
  if (annualTarget <= 0) {
    return (
      <div className="o-card flex flex-wrap items-center justify-between gap-2 border-l-4 p-4" style={{ borderLeftColor: "var(--o-warning)" }}>
        <div>
          <div className="font-display text-sm font-extrabold text-gray-700">Revenue target</div>
          <div className="text-sm font-medium text-gray-500">No office targets set yet — add an annual target per office in Settings → Users &amp; Teams.</div>
        </div>
        <div className="text-sm font-bold text-gray-700">Won {periodLabel.toLowerCase()}: {formatINR(actual)}</div>
      </div>
    );
  }
  const pct = periodTarget > 0 ? Math.min(100, Math.round((actual / periodTarget) * 100)) : 0;
  const onTrack = actual >= periodTarget;
  return (
    <div className="o-card p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="font-display text-sm font-extrabold text-gray-700">
          Target vs actual — {periodLabel.toLowerCase()}
        </div>
        <div className="text-sm font-semibold text-gray-500">
          Annual company target {formatINRCompact(annualTarget)}
        </div>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <span className="font-display text-2xl font-extrabold text-gray-900">{formatINR(actual)}</span>
          <span className="ml-1 text-sm font-semibold text-gray-500">of {formatINR(periodTarget)}</span>
        </div>
        <span className={`o-pill ${onTrack ? "bg-green-100 text-o-success" : "bg-amber-100 text-amber-700"}`}>
          {pct}% {onTrack ? "· on target" : "· to target"}
        </span>
      </div>
      <div className="mt-2 h-3 overflow-hidden rounded-full bg-gray-100">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: onTrack ? "var(--o-success)" : "var(--o-brand-gradient)" }} />
      </div>
    </div>
  );
}

function OfficeComparison({ offices }: { offices: ExecDashboard["offices"] }) {
  const maxRev = Math.max(1, ...offices.map((o) => o.wonValue));
  return (
    <div className="o-card overflow-hidden p-0">
      <div className="flex items-center gap-2 border-b border-[#e3eaf6] px-4 py-3">
        <Building2 size={15} className="text-gray-500" />
        <div className="font-display text-sm font-extrabold text-gray-700">Office vs office</div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-base">
          <thead>
            <tr className="bg-[#e9eefb] text-left text-xs uppercase tracking-wide text-gray-500">
              <th className="px-4 py-3 font-display font-extrabold">Office</th>
              <th className="px-3 py-3 text-center font-display font-extrabold">People</th>
              <th className="px-3 py-3 text-center font-display font-extrabold">New</th>
              <th className="px-3 py-3 text-center font-display font-extrabold">Won</th>
              <th className="px-3 py-3 text-center font-display font-extrabold">Win rate</th>
              <th className="px-3 py-3 text-right font-display font-extrabold">Revenue (period)</th>
              <th className="px-3 py-3 text-right font-display font-extrabold">Open pipeline</th>
            </tr>
          </thead>
          <tbody>
            {offices.map((o) => (
              <tr key={o.teamId} className="border-b border-[#e3eaf6] last:border-0 hover:bg-[#eef3fc]">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: ODOO_COLORS[o.color] ?? "#888" }} />
                    <span className="font-bold text-gray-900">{o.name}</span>
                  </div>
                  {o.targetRevenue > 0 && (
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-1.5 w-28 overflow-hidden rounded-full bg-gray-100">
                        <div
                          className="h-full rounded-full bg-brand"
                          style={{ width: `${o.targetForPeriod > 0 ? Math.min(100, Math.round((o.wonValue / o.targetForPeriod) * 100)) : 0}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-gray-400">
                        {o.targetForPeriod > 0 ? Math.round((o.wonValue / o.targetForPeriod) * 100) : 0}% of {formatINRCompact(o.targetForPeriod)}
                      </span>
                    </div>
                  )}
                </td>
                <td className="px-3 py-3 text-center font-semibold text-gray-700">{o.members}</td>
                <td className="px-3 py-3 text-center font-semibold text-gray-700">{o.newLeads}</td>
                <td className="px-3 py-3 text-center">
                  <span className="o-pill bg-green-100 text-o-success">{o.won}</span>
                </td>
                <td className="px-3 py-3 text-center font-semibold text-gray-700">{o.winRate}%</td>
                <td className="px-3 py-3 text-right">
                  <div className="font-bold text-gray-800">{formatINR(o.wonValue)}</div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-100">
                    <div className="h-full rounded-full" style={{ width: `${(o.wonValue / maxRev) * 100}%`, background: "var(--o-brand-gradient)" }} />
                  </div>
                </td>
                <td className="px-3 py-3 text-right font-semibold text-gray-700">{formatINR(o.activeValue)}</td>
              </tr>
            ))}
            {offices.length === 0 && (
              <tr><td colSpan={7} className="py-10 text-center font-medium text-gray-400">No offices configured yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RevenueTrend({ trend, growth }: { trend: ExecDashboard["revenueTrend"]; growth: number | null }) {
  const max = Math.max(1, ...trend.map((t) => t.value));
  return (
    <div className="o-card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="font-display text-sm font-extrabold text-gray-700">Revenue won — last 12 months</div>
        {growth !== null && (
          <span className={`o-pill ${growth >= 0 ? "bg-green-100 text-o-success" : "bg-red-100 text-o-danger"}`}>
            {growth >= 0 ? "▲" : "▼"} {Math.abs(growth)}% MoM
          </span>
        )}
      </div>
      <div className="flex h-40 items-end gap-1.5">
        {trend.map((t, i) => (
          <div key={i} className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${t.month}: ${formatINR(t.value)}`}>
            <span className="text-[10px] font-semibold text-gray-400 opacity-0 group-hover:opacity-100">{formatINRCompact(t.value)}</span>
            <div
              className="w-full rounded-t"
              style={{ height: `${Math.max(2, (t.value / max) * 120)}px`, background: "var(--o-brand-gradient)" }}
            />
            <span className="truncate text-[10px] font-medium text-gray-400">{t.month}</span>
          </div>
        ))}
        {trend.length === 0 && <div className="text-sm text-gray-400">No revenue history yet.</div>}
      </div>
    </div>
  );
}
