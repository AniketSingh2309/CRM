"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Plus, Power } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { upsertAutomationRule, toggleAutomationRule, deleteAutomationRule } from "@/app/actions/settings";
import { cn } from "@/lib/utils";
import { Hl } from "@/components/brand/Highlight";

type Rule = {
  id: string;
  name: string;
  trigger: string;
  condition: unknown;
  actions: unknown;
  active: boolean;
};
type Stage = { id: string; name: string };

const TRIGGERS = [
  ["ON_CREATE", "When a lead is created"],
  ["ON_STAGE_CHANGE", "When stage changes to…"],
  ["ON_FIELD_CHANGE", "When a field changes"],
  ["ON_INACTIVITY_DAYS", "After N days of inactivity"],
] as const;

const ACT_TYPES = ["CALL", "EMAIL", "MEETING", "TODO", "FOLLOW_UP"];

export function AutomationClient({ rules, stages }: { rules: Rule[]; stages: Stage[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [creating, setCreating] = useState(false);

  function sentence(r: Rule): string {
    const cond = (r.condition || {}) as Record<string, unknown>;
    const acts = (r.actions || []) as { kind: string; activityType?: string; summary?: string; dueInDays?: number; assignTo?: string }[];
    let when = "";
    switch (r.trigger) {
      case "ON_CREATE": when = "When a lead is created"; break;
      case "ON_STAGE_CHANGE": when = `When stage changes to ${stages.find((s) => s.id === cond.toStageId)?.name ?? "…"}`; break;
      case "ON_FIELD_CHANGE": when = `When ${cond.field ?? "a field"} changes`; break;
      case "ON_INACTIVITY_DAYS": when = `After ${cond.days ?? 7} days of inactivity`; break;
    }
    const a = acts[0];
    const then = a?.kind === "CREATE_ACTIVITY"
      ? `create activity “${a.summary}” (${a.activityType}) due in ${a.dueInDays ?? 0} day(s) for ${a.assignTo === "ACTOR" ? "actor" : "salesperson"}`
      : "run action";
    return `${when} → ${then}`;
  }

  return (
    <div className="mx-auto w-full max-w-6xl p-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold tracking-tight text-gray-900">Automation <Hl>Rules</Hl></h1>
        <button className="o-btn o-btn-primary" onClick={() => setCreating(true)}><Plus size={14} /> New rule</button>
      </div>

      <div className="flex flex-col gap-2">
        {rules.map((r) => (
          <div key={r.id} className="o-card flex items-center gap-3 p-3">
            <button
              onClick={async () => { await toggleAutomationRule(r.id, !r.active); router.refresh(); }}
              className={cn("rounded p-1", r.active ? "text-o-success" : "text-gray-300")}
              title={r.active ? "Active" : "Inactive"}
            >
              <Power size={16} />
            </button>
            <div className="min-w-0 flex-1">
              <div className="text-md font-medium text-gray-800">{r.name}</div>
              <div className="text-sm text-gray-500">{sentence(r)}</div>
            </div>
            <button className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-o-danger" onClick={async () => { if (confirm("Delete rule?")) { await deleteAutomationRule(r.id); router.refresh(); } }}>
              <Trash2 size={15} />
            </button>
          </div>
        ))}
        {rules.length === 0 && <div className="text-sm text-gray-400">No rules yet.</div>}
      </div>

      {creating && (
        <RuleForm
          stages={stages}
          onCancel={() => setCreating(false)}
          onSave={async (payload) => {
            const res = await upsertAutomationRule(null, payload);
            if (!res.ok) toast({ kind: "danger", title: "Failed", message: res.error });
            else { setCreating(false); router.refresh(); }
          }}
        />
      )}
    </div>
  );
}

function RuleForm({
  stages, onSave, onCancel,
}: {
  stages: Stage[];
  onSave: (payload: unknown) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [trigger, setTrigger] = useState("ON_STAGE_CHANGE");
  const [toStageId, setToStageId] = useState(stages[0]?.id || "");
  const [days, setDays] = useState("7");
  const [activityType, setActivityType] = useState("CALL");
  const [summary, setSummary] = useState("");
  const [dueInDays, setDueInDays] = useState("0");

  function save() {
    const condition =
      trigger === "ON_STAGE_CHANGE" ? { toStageId } :
      trigger === "ON_INACTIVITY_DAYS" ? { days: Number(days) } : {};
    onSave({
      name: name || "Untitled rule",
      trigger,
      condition,
      actions: [{ kind: "CREATE_ACTIVITY", activityType, summary: summary || "Follow up", dueInDays: Number(dueInDays), assignTo: "SALESPERSON" }],
      active: true,
    });
  }

  return (
    <div className="o-card mt-4 p-4">
      <div className="mb-3 text-md font-semibold text-gray-700">New automation rule</div>
      <div className="grid grid-cols-2 gap-3">
        <label className="col-span-2 flex flex-col gap-1">
          <span className="o-label">Name</span>
          <input className="o-input" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="o-label">Trigger</span>
          <select className="o-select" value={trigger} onChange={(e) => setTrigger(e.target.value)}>
            {TRIGGERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        {trigger === "ON_STAGE_CHANGE" && (
          <label className="flex flex-col gap-1">
            <span className="o-label">To stage</span>
            <select className="o-select" value={toStageId} onChange={(e) => setToStageId(e.target.value)}>
              {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        )}
        {trigger === "ON_INACTIVITY_DAYS" && (
          <label className="flex flex-col gap-1">
            <span className="o-label">Days</span>
            <input type="number" className="o-input" value={days} onChange={(e) => setDays(e.target.value)} />
          </label>
        )}
        <div className="col-span-2 border-t border-gray-200 pt-2 text-sm font-semibold uppercase text-gray-400">Then create activity</div>
        <label className="flex flex-col gap-1">
          <span className="o-label">Activity type</span>
          <select className="o-select" value={activityType} onChange={(e) => setActivityType(e.target.value)}>
            {ACT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="o-label">Due in (days)</span>
          <input type="number" className="o-input" value={dueInDays} onChange={(e) => setDueInDays(e.target.value)} />
        </label>
        <label className="col-span-2 flex flex-col gap-1">
          <span className="o-label">Summary</span>
          <input className="o-input" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="e.g. Follow up on proposal" />
        </label>
      </div>
      <div className="mt-3 flex gap-2">
        <button className="o-btn o-btn-primary" onClick={save}>Save</button>
        <button className="o-btn o-btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
