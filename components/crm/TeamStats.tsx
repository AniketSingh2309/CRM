"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, Trophy, ThumbsDown, ChevronDown, ChevronRight, Search } from "lucide-react";
import type { TeamStats as TeamStatsData, PeriodKey, PersonLeads, TeamLead } from "@/lib/queries/team";
import { Hl } from "@/components/brand/Highlight";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { ROLE_LABEL } from "@/lib/roles";
import { formatINR, formatINRCompact } from "@/lib/utils";
import type { Role } from "@prisma/client";

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "daily", label: "Today" },
  { key: "weekly", label: "This week" },
  { key: "monthly", label: "This month" },
  { key: "yearly", label: "This year" },
];

const TONE: Record<PeriodKey, string> = {
  daily: "o-card-purple",
  weekly: "o-card-blue",
  monthly: "o-card-yellow",
  yearly: "o-card-green",
};

const STATUS_STYLE: Record<TeamLead["status"], string> = {
  won: "bg-green-100 text-o-success",
  lost: "bg-red-100 text-o-danger",
  active: "bg-brand/10 text-brand",
};

export function TeamStats({ stats, people = [] }: { stats: TeamStatsData; people?: PersonLeads[] }) {
  function exportCsv() {
    const header = [
      "Salesperson",
      "Today Won", "Today Lost",
      "Week Won", "Week Lost",
      "Month Won", "Month Lost",
      "Year Won", "Year Lost",
    ];
    const rows = stats.people.map((p) =>
      [
        p.name,
        p.periods.daily.won, p.periods.daily.lost,
        p.periods.weekly.won, p.periods.weekly.lost,
        p.periods.monthly.won, p.periods.monthly.lost,
        p.periods.yearly.won, p.periods.yearly.lost,
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")
    );
    const totalRow = [
      "TOTAL",
      stats.totals.daily.won, stats.totals.daily.lost,
      stats.totals.weekly.won, stats.totals.weekly.lost,
      stats.totals.monthly.won, stats.totals.monthly.lost,
      stats.totals.yearly.won, stats.totals.yearly.lost,
    ].map((v) => `"${v}"`).join(",");
    const csv = [header.join(","), ...rows, totalRow].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `team-won-lost-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-gray-900">Team <Hl>Performance</Hl></h1>
          <p className="mt-0.5 text-sm font-medium text-gray-500">Won &amp; lost across the team — daily, weekly, monthly and yearly.</p>
        </div>
        <button className="o-btn o-btn-primary" onClick={exportCsv}>
          <Download size={15} /> Export CSV
        </button>
      </div>

      {/* Period summary tiles */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PERIODS.map(({ key, label }) => {
          const c = stats.totals[key];
          const rate = c.won + c.lost > 0 ? Math.round((c.won / (c.won + c.lost)) * 100) : 0;
          return (
            <div key={key} className={`o-card ${TONE[key]} p-4`}>
              <div className="font-display text-sm font-extrabold uppercase tracking-wide text-gray-500">{label}</div>
              <div className="mt-2 flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <Trophy size={18} className="text-o-success" />
                  <span className="font-display text-2xl font-extrabold text-gray-800">{c.won}</span>
                  <span className="text-sm font-semibold text-gray-500">won</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <ThumbsDown size={18} className="text-o-danger" />
                  <span className="font-display text-2xl font-extrabold text-gray-800">{c.lost}</span>
                  <span className="text-sm font-semibold text-gray-500">lost</span>
                </div>
              </div>
              <div className="mt-1 text-sm font-semibold text-gray-500">Win rate {rate}%</div>
            </div>
          );
        })}
      </div>

      {/* Per-person breakdown */}
      <div className="o-card overflow-hidden p-0">
        <table className="w-full border-collapse text-base">
          <thead>
            <tr className="bg-[#e9eefb] text-left text-xs uppercase tracking-wide text-gray-500">
              <th className="px-4 py-3 font-display font-extrabold">Salesperson</th>
              {PERIODS.map((p) => (
                <th key={p.key} className="px-3 py-3 text-center font-display font-extrabold">{p.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {stats.people.map((person) => (
              <tr key={person.userId} className="border-b border-[#e3eaf6] last:border-0 hover:bg-[#eef3fc]">
                <td className="px-4 py-3 font-bold text-gray-900">{person.name}</td>
                {PERIODS.map((p) => {
                  const c = person.periods[p.key];
                  return (
                    <td key={p.key} className="px-3 py-3 text-center">
                      <span className="inline-flex items-center gap-2">
                        <span className="o-pill bg-green-100 text-o-success">{c.won} W</span>
                        <span className="o-pill bg-red-100 text-o-danger">{c.lost} L</span>
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
            {stats.people.length === 0 && (
              <tr><td colSpan={5} className="py-14 text-center font-medium text-gray-400">No won/lost activity yet this year.</td></tr>
            )}
          </tbody>
          <tfoot>
            <tr className="bg-[#f4f8fd]">
              <td className="border-t-[1.5px] border-[#d5e1f2] px-4 py-2.5 font-display font-extrabold text-gray-700">Total</td>
              {PERIODS.map((p) => {
                const c = stats.totals[p.key];
                return (
                  <td key={p.key} className="border-t-[1.5px] border-[#d5e1f2] px-3 py-2.5 text-center font-display font-extrabold text-gray-800">
                    {c.won} W · {c.lost} L
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Detailed per-salesperson lead books */}
      <PersonLeadsSection people={people} />
    </div>
  );
}

/** Expandable per-person lead books so higher roles can inspect team members' leads. */
export function PersonLeadsSection({ people }: { people: PersonLeads[] }) {
  return (
    <div className="mt-2">
      <h2 className="mb-1 text-lg font-bold tracking-tight text-gray-900">Each person&apos;s <Hl>leads</Hl></h2>
      <p className="mb-3 text-sm font-medium text-gray-500">Every lead owned by each person, with its current stage. Click a lead to open it.</p>
      <div className="flex flex-col gap-3">
        {people.map((p) => (
          <PersonBook key={p.userId} person={p} />
        ))}
        {people.length === 0 && (
          <div className="o-card p-6 text-center font-medium text-gray-400">No leads yet.</div>
        )}
      </div>
    </div>
  );
}

function exportPersonLeads(p: PersonLeads) {
  const header = ["Opportunity", "Institution", "Stage", "Status", "Expected Revenue", "City", "Phone", "Priority", "Created", "Last activity"];
  const rows = p.leads.map((l) =>
    [l.name, l.institutionName, l.stageName, l.status, l.expectedRevenue, l.city || "", l.phone || "", l.priority,
     l.createdAt.slice(0, 10), l.lastActivityAt ? l.lastActivityAt.slice(0, 10) : ""]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")
  );
  const csv = [header.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${p.name.replace(/\s+/g, "-").toLowerCase()}-leads-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function PersonBook({ person }: { person: PersonLeads }) {
  const [open, setOpen] = useState(true);
  const [q, setQ] = useState("");
  const filtered = q.trim()
    ? person.leads.filter((l) =>
        `${l.name} ${l.institutionName} ${l.stageName} ${l.city ?? ""} ${l.phone ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())
      )
    : person.leads;

  return (
    <div className="o-card overflow-hidden p-0">
      {/* header */}
      <div className="flex flex-wrap items-center gap-3 bg-[#eef3fc] px-4 py-3">
        <button className="flex items-center gap-2" onClick={() => setOpen((o) => !o)}>
          {open ? <ChevronDown size={18} className="text-gray-500" /> : <ChevronRight size={18} className="text-gray-500" />}
          <span className="font-display text-md font-extrabold text-gray-900">{person.name}</span>
          {person.role in ROLE_LABEL ? (
            <RoleBadge role={person.role as Role} size="xs" />
          ) : (
            <span className="o-pill bg-gray-200 uppercase text-gray-600">{person.role}</span>
          )}
        </button>
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-gray-600">
          <span className="o-pill bg-gray-200 text-gray-700">{person.total} leads</span>
          <span className="o-pill bg-brand/10 text-brand">{person.activeCount} active</span>
          <span className="o-pill bg-green-100 text-o-success">{person.wonCount} won</span>
          <span className="o-pill bg-red-100 text-o-danger">{person.lostCount} lost</span>
          <span className="o-pill bg-amber-100 text-amber-700">{formatINRCompact(person.totalValue)} pipeline</span>
        </div>
        <button
          className="o-btn o-btn-ghost ml-auto py-1"
          onClick={() => exportPersonLeads(person)}
          disabled={person.leads.length === 0}
          title="Export this person's leads"
        >
          <Download size={14} /> Export
        </button>
      </div>

      {open && (
        <div>
          {/* stage distribution */}
          {person.stageCounts.length > 0 && (
            <div className="flex flex-wrap gap-1.5 border-b border-[#e3eaf6] px-4 py-2.5">
              {person.stageCounts.map((s) => (
                <span key={s.stage} className="o-chip">{s.stage} · {s.count}</span>
              ))}
            </div>
          )}

          {person.leads.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm font-medium text-gray-400">No leads assigned.</div>
          ) : (
            <>
              <div className="flex items-center gap-2 border-b border-[#e3eaf6] px-4 py-2">
                <Search size={14} className="text-gray-400" />
                <input
                  className="w-full max-w-xs border-0 bg-transparent text-base outline-none"
                  placeholder="Filter these leads…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
                <span className="ml-auto text-sm font-medium text-gray-400">{filtered.length} shown</span>
              </div>
              <div className="max-h-[460px] overflow-auto">
                <table className="w-full border-collapse text-base">
                  <thead className="sticky top-0 z-[1]">
                    <tr className="bg-[#f4f8fd] text-left text-xs uppercase tracking-wide text-gray-500">
                      <th className="px-4 py-2.5 font-display font-extrabold">Opportunity</th>
                      <th className="px-3 py-2.5 font-display font-extrabold">Stage</th>
                      <th className="px-3 py-2.5 font-display font-extrabold">Status</th>
                      <th className="px-3 py-2.5 text-right font-display font-extrabold">Expected</th>
                      <th className="px-3 py-2.5 font-display font-extrabold">City</th>
                      <th className="px-3 py-2.5 font-display font-extrabold">Last activity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((l) => (
                      <tr key={l.id} className="border-b border-[#e3eaf6] last:border-0 hover:bg-[#eef3fc]">
                        <td className="px-4 py-2.5">
                          <Link href={`/crm/leads/${l.id}`} className="font-bold text-gray-900 hover:text-brand">
                            {l.institutionName}
                          </Link>
                          {l.name && l.name !== l.institutionName && (
                            <div className="text-sm text-gray-400">{l.name}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5"><span className="o-chip">{l.stageName}</span></td>
                        <td className="px-3 py-2.5">
                          <span className={`o-pill ${STATUS_STYLE[l.status]} uppercase`}>{l.status}</span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-gray-700">{formatINR(l.expectedRevenue)}</td>
                        <td className="px-3 py-2.5 text-gray-600">{l.city || "—"}</td>
                        <td className="px-3 py-2.5 text-gray-500">{l.lastActivityAt ? l.lastActivityAt.slice(0, 10) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
