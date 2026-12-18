"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, Users as UsersIcon, Trash2, Plus } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { ODOO_COLORS } from "@/lib/utils";
import { ASSIGNABLE_ROLES, ROLE_LABEL, ROLE_DESC } from "@/lib/roles";
import {
  updateUserRole,
  updateUserColor,
  updateUserTeam,
  createUser,
  createTeam,
  updateTeam,
  deleteTeam,
} from "@/app/actions/settings";
import { formatINRCompact } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import { Hl } from "@/components/brand/Highlight";
import type { Role } from "@prisma/client";

type U = {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  role: Role;
  color: number;
  teamId: string | null;
  gmailConnected: boolean;
  calendarConnected: boolean;
};
type T = { id: string; name: string; color: number; targetRevenue: number; members: number };

const FIXED = (r: Role) => r === "CEO" || r === "COO";

export function UsersClient({
  users,
  teams,
  canManage,
  meId,
}: {
  users: U[];
  teams: T[];
  canManage: boolean;
  meId: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();

  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "—";

  // create-user form
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<{ name: string; email: string; password: string; role: Role; teamId: string }>({
    name: "", email: "", password: "", role: "TEAM", teamId: "",
  });
  const [newTeam, setNewTeam] = useState("");

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, okMsg: string) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast({ title: okMsg });
        router.refresh();
      } else {
        toast({ title: res.error || "Something went wrong", kind: "danger" });
      }
    });

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold tracking-tight text-gray-900">
          Team <Hl>Members</Hl>
        </h1>
        {canManage && (
          <button className="o-btn o-btn-primary" onClick={() => setShowCreate((s) => !s)}>
            <UserPlus size={15} /> New user
          </button>
        )}
      </div>

      {/* Create user */}
      {canManage && showCreate && (
        <div className="o-card space-y-3 p-4">
          <div className="text-sm font-bold text-gray-700">Create a user & assign a role</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              className="o-input" placeholder="Full name"
              value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <input
              className="o-input" placeholder="email@core5.co.in" type="email"
              value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <input
              className="o-input" placeholder="Temporary password (min 6)" type="text"
              value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-2">
              <select className="o-select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
                {ASSIGNABLE_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </select>
              <select className="o-select" value={form.teamId} onChange={(e) => setForm({ ...form, teamId: e.target.value })}>
                <option value="">No team</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          </div>
          <p className="text-xs text-gray-500">{ROLE_DESC[form.role]}</p>
          <div className="flex items-center gap-2">
            <button
              className="o-btn o-btn-primary"
              disabled={pending}
              onClick={() =>
                run(
                  () => createUser({ name: form.name, email: form.email, password: form.password, role: form.role, teamId: form.teamId || null }),
                  "User created"
                )
              }
            >
              Create user
            </button>
            <button className="o-btn o-btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
            <span className="text-xs text-gray-400">They sign in with their email / first name + this password.</span>
          </div>
        </div>
      )}

      {/* Users table */}
      <div className="o-card overflow-hidden">
        <table className="w-full text-base">
          <thead className="bg-gray-100 text-left text-sm text-gray-500">
            <tr>
              <th className="px-3 py-2 font-medium">User</th>
              <th className="px-3 py-2 font-medium">Role</th>
              <th className="px-3 py-2 font-medium">Team</th>
              <th className="px-3 py-2 font-medium">Google</th>
              <th className="px-3 py-2 font-medium">Colour</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-gray-100">
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Avatar name={u.name} email={u.email} image={u.image} color={u.color} size={28} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-800">{u.name || "—"}</span>
                        {u.id === meId && <span className="text-xs text-gray-400">(you)</span>}
                      </div>
                      <div className="text-sm text-gray-500">{u.email}</div>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-2">
                  {FIXED(u.role) || !canManage ? (
                    <RoleBadge role={u.role} />
                  ) : (
                    <select
                      className="o-select w-32"
                      value={u.role}
                      disabled={pending}
                      onChange={(e) => run(() => updateUserRole(u.id, e.target.value as Role), "Role updated")}
                    >
                      {ASSIGNABLE_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                    </select>
                  )}
                </td>
                <td className="px-3 py-2">
                  {FIXED(u.role) || !canManage ? (
                    <span className="text-sm text-gray-600">{teamName(u.teamId)}</span>
                  ) : (
                    <select
                      className="o-select w-36"
                      value={u.teamId ?? ""}
                      disabled={pending}
                      onChange={(e) => run(() => updateUserTeam(u.id, e.target.value || null), "Team updated")}
                    >
                      <option value="">No team</option>
                      {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  )}
                </td>
                <td className="px-3 py-2 text-sm">
                  <span className={u.gmailConnected ? "text-o-success" : "text-gray-400"}>Gmail</span>
                  {" · "}
                  <span className={u.calendarConnected ? "text-o-success" : "text-gray-400"}>Calendar</span>
                </td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1">
                    {ODOO_COLORS.map((c, i) => i === 0 ? null : (
                      <button
                        key={i}
                        className={`h-4 w-4 rounded-full ${u.color === i ? "ring-2 ring-offset-1 ring-gray-500" : ""}`}
                        style={{ background: c }}
                        onClick={() => run(() => updateUserColor(u.id, i), "Colour updated")}
                      />
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!canManage && <p className="text-sm text-gray-400">Only the CEO, COO and admins can create users or change roles.</p>}

      {/* Teams / Offices */}
      {canManage && (
        <div className="o-card p-4">
          <div className="mb-1 flex items-center gap-2 text-sm font-bold text-gray-700">
            <UsersIcon size={15} /> Offices &amp; teams
          </div>
          <p className="mb-3 text-xs text-gray-500">
            Set each office&apos;s <b>annual revenue target</b> — the CEO portal shows progress against it, prorated to the selected period.
          </p>
          <div className="divide-y divide-gray-100">
            {teams.map((t) => (
              <TeamRow key={t.id} team={t} pending={pending} run={run} />
            ))}
            {teams.length === 0 && <span className="text-sm text-gray-400">No offices yet.</span>}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <input
              className="o-input w-56" placeholder="New team name (e.g. Delhi)"
              value={newTeam} onChange={(e) => setNewTeam(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && newTeam.trim()) {
                  run(() => createTeam(newTeam.trim()), "Team created");
                  setNewTeam("");
                }
              }}
            />
            <button
              className="o-btn o-btn-secondary"
              disabled={pending || !newTeam.trim()}
              onClick={() => { run(() => createTeam(newTeam.trim()), "Team created"); setNewTeam(""); }}
            >
              <Plus size={14} /> Add office
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function TeamRow({
  team,
  pending,
  run,
}: {
  team: T;
  pending: boolean;
  run: (fn: () => Promise<{ ok: boolean; error?: string }>, okMsg: string) => void;
}) {
  const [target, setTarget] = useState(String(team.targetRevenue || ""));

  function saveTarget() {
    const n = Number(target || 0);
    if (n === team.targetRevenue) return;
    run(() => updateTeam(team.id, { targetRevenue: n }), "Target updated");
  }

  return (
    <div className="flex flex-wrap items-center gap-3 py-2.5">
      <span className="h-3 w-3 rounded-full" style={{ background: ODOO_COLORS[team.color] ?? "#888" }} />
      <span className="min-w-28 font-medium text-gray-800">{team.name}</span>
      <span className="o-pill bg-gray-100 text-gray-500">{team.members} {team.members === 1 ? "member" : "members"}</span>

      <label className="ml-auto flex items-center gap-2 text-sm text-gray-500">
        Annual target ₹
        <input
          className="o-input w-36 text-right"
          type="number"
          min={0}
          step={100000}
          placeholder="0"
          value={target}
          disabled={pending}
          onChange={(e) => setTarget(e.target.value)}
          onBlur={saveTarget}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
        />
      </label>
      {team.targetRevenue > 0 && (
        <span className="text-xs font-semibold text-gray-400">{formatINRCompact(team.targetRevenue)}/yr</span>
      )}

      <button
        className="rounded-full p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600"
        title={team.members > 0 ? "Remove office (members become team-less)" : "Delete office"}
        disabled={pending}
        onClick={() => run(() => deleteTeam(team.id), "Office removed")}
      >
        <Trash2 size={15} />
      </button>
    </div>
  );
}
