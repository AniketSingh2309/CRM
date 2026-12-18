import { TrendingUp, Trophy, Phone, CalendarDays, Target } from "lucide-react";
import { formatINRCompact } from "@/lib/utils";
import { Hl } from "@/components/brand/Highlight";
import type { ReportData } from "@/lib/queries/reporting";

/**
 * CEO-only combined analytics band — company-wide KPIs and the biggest books,
 * shown above the per-person breakdown on the Executive page.
 */
export function ExecutiveBand({ report }: { report: ReportData }) {
  const { kpis } = report;
  const tiles = [
    { label: "New this week", value: String(kpis.newThisWeek), Icon: TrendingUp, color: "#6366F1", tint: "#eef0ff" },
    { label: "Won this month", value: String(kpis.wonThisMonth), Icon: Trophy, color: "#10B981", tint: "#e4f8ee" },
    { label: "Conversion", value: `${kpis.conversionRate}%`, Icon: Target, color: "#F59E0B", tint: "#fef3dd" },
    { label: "Calls this week", value: String(kpis.callsThisWeek), Icon: Phone, color: "#0EA5E9", tint: "#e5f2fe" },
    { label: "Meetings ahead", value: String(kpis.meetingsScheduled), Icon: CalendarDays, color: "#EC4899", tint: "#fdecf5" },
  ];

  const sellers = [...report.bySalesperson].sort((a, b) => b.value - a.value).slice(0, 6);
  const maxVal = Math.max(1, ...sellers.map((s) => s.value));
  const stages = report.byStage;
  const maxStage = Math.max(1, ...stages.map((s) => s.count));

  return (
    <div className="mb-6 space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-gray-900">
          Executive <Hl>Overview</Hl>
        </h1>
        <p className="mt-0.5 text-sm font-medium text-gray-500">Company-wide performance across every team.</p>
      </div>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map((t) => (
          <div key={t.label} className="o-card flex items-center gap-3 p-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ background: t.tint, color: t.color }}>
              <t.Icon size={18} strokeWidth={2.3} />
            </span>
            <div className="min-w-0">
              <div className="font-display text-xl font-extrabold leading-none text-gray-900">{t.value}</div>
              <div className="truncate text-xs font-semibold text-gray-500">{t.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Revenue by person */}
        <div className="o-card p-4">
          <div className="mb-3 font-display text-sm font-extrabold text-gray-700">Pipeline value by person</div>
          <div className="space-y-2.5">
            {sellers.map((s) => (
              <div key={s.name} className="flex items-center gap-3">
                <div className="w-28 truncate text-sm font-medium text-gray-600">{s.name}</div>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-gray-100">
                  <div className="h-full rounded-full" style={{ width: `${(s.value / maxVal) * 100}%`, background: "var(--o-brand-gradient)" }} />
                </div>
                <div className="w-20 text-right text-sm font-bold text-gray-800">{formatINRCompact(s.value)}</div>
              </div>
            ))}
            {sellers.length === 0 && <div className="text-sm text-gray-400">No active pipeline yet.</div>}
          </div>
        </div>

        {/* Leads by stage */}
        <div className="o-card p-4">
          <div className="mb-3 font-display text-sm font-extrabold text-gray-700">Open leads by stage</div>
          <div className="space-y-2.5">
            {stages.map((s) => (
              <div key={s.name} className="flex items-center gap-3">
                <div className="w-28 truncate text-sm font-medium text-gray-600">{s.name}</div>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-gray-100">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${(s.count / maxStage) * 100}%` }} />
                </div>
                <div className="w-10 text-right text-sm font-bold text-gray-800">{s.count}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
