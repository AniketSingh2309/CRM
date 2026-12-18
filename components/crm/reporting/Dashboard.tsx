"use client";

import {
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Legend,
} from "recharts";
import { UserPlus, PhoneCall, CalendarCheck, Trophy, Percent } from "lucide-react";
import type { ReportData } from "@/lib/queries/reporting";
import { formatINRCompact } from "@/lib/utils";
import { Hl } from "@/components/brand/Highlight";

const PIE_COLORS = ["#4F46E5", "#0EA5E9", "#F59E0B", "#10B981", "#15367A", "#EC4899", "#14B8A6"];
const USER_COLORS = ["#4F46E5", "#0EA5E9", "#F59E0B", "#10B981", "#EC4899"];

export function Dashboard({ data }: { data: ReportData }) {
  return (
    <div className="h-full overflow-auto bg-gray-100 p-4">
      <h1 className="mb-4 text-2xl font-bold tracking-tight text-gray-900">
        Your pipeline, <Hl>at a glance.</Hl>
      </h1>
      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Kpi tone="o-card-purple" chip="#15367A" icon={<UserPlus size={18} />} label="New leads (7d)" value={data.kpis.newThisWeek} />
        <Kpi tone="o-card-blue" chip="#0EA5E9" icon={<PhoneCall size={18} />} label="Calls (7d)" value={data.kpis.callsThisWeek} />
        <Kpi tone="o-card-pink" chip="#EC4899" icon={<CalendarCheck size={18} />} label="Upcoming meetings" value={data.kpis.meetingsScheduled} />
        <Kpi tone="o-card-yellow" chip="#F59E0B" icon={<Trophy size={18} />} label="Won this month" value={data.kpis.wonThisMonth} />
        <Kpi tone="o-card-green" chip="#10B981" icon={<Percent size={18} />} label="Conversion" value={`${data.kpis.conversionRate}%`} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Pipeline value by stage">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data.byStage} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E7E9ED" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => formatINRCompact(v)} tick={{ fontSize: 11 }} width={60} />
              <Tooltip formatter={(v: number) => formatINRCompact(v)} />
              <Bar dataKey="value" fill="#4F46E5" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Leads by institution type">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={data.byType} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                {data.byType.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Leads by salesperson">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data.bySalesperson} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E7E9ED" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#0EA5E9" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Calls per user per day (14d)">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data.callsPerDay} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E7E9ED" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} interval={1} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Legend />
              {data.users.map((u, i) => (
                <Bar key={u} dataKey={u} stackId="calls" fill={USER_COLORS[i % USER_COLORS.length]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Leads created by month">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data.byMonth} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E7E9ED" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#F59E0B" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}

function Kpi({ icon, label, value, tone, chip }: { icon: React.ReactNode; label: string; value: number | string; tone: string; chip: string }) {
  return (
    <div className={`o-card ${tone} flex items-center gap-3 p-4`}>
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-white" style={{ background: chip, boxShadow: `0 4px 12px ${chip}55` }}>
        {icon}
      </span>
      <div>
        <div className="font-display text-2xl font-extrabold text-gray-900">{value}</div>
        <div className="text-sm font-semibold text-gray-600">{label}</div>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="o-card p-4">
      <div className="font-display mb-3 text-md font-extrabold text-gray-800">{title}</div>
      {children}
    </div>
  );
}
