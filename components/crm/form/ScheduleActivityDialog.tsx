"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { scheduleActivityAction } from "@/app/actions/activities";
import { toLocalInputValue, istToUtc } from "@/lib/ist";
import { addDays } from "date-fns";

const TYPES = [
  ["TODO", "To-Do"],
  ["CALL", "Call"],
  ["EMAIL", "Email"],
  ["MEETING", "Meeting"],
  ["FOLLOW_UP", "Follow-up"],
] as const;

export function ScheduleActivityDialog({
  leadId,
  salespeople,
  defaultAssignee,
  open,
  onOpenChange,
}: {
  leadId: string;
  salespeople: { id: string; name: string | null; email: string }[];
  defaultAssignee?: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [type, setType] = useState("TODO");
  const [summary, setSummary] = useState("");
  const [note, setNote] = useState("");
  const [due, setDue] = useState(toLocalInputValue(new Date()));
  const [assignee, setAssignee] = useState(defaultAssignee || "");

  function quick(days: number) {
    setDue(toLocalInputValue(addDays(new Date(), days)));
  }

  function submit() {
    if (!summary.trim()) return;
    start(async () => {
      const res = await scheduleActivityAction({
        leadId,
        type,
        summary,
        note,
        dueDate: istToUtc(due),
        assignedToId: assignee || undefined,
      });
      if (!res.ok) {
        toast({ kind: "danger", title: "Failed", message: res.error });
        return;
      }
      toast({ title: "Activity scheduled" });
      onOpenChange(false);
      setSummary("");
      setNote("");
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Schedule Activity"
      footer={
        <>
          <button className="o-btn o-btn-primary" disabled={pending || !summary.trim()} onClick={submit}>Schedule</button>
          <button className="o-btn o-btn-ghost" onClick={() => onOpenChange(false)}>Cancel</button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className="o-label">Activity type</span>
          <select className="o-select" value={type} onChange={(e) => setType(e.target.value)}>
            {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="o-label">Assigned to</span>
          <select className="o-select" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">(me)</option>
            {salespeople.map((u) => <option key={u.id} value={u.id}>{u.name || u.email}</option>)}
          </select>
        </label>
        <label className="col-span-2 flex flex-col gap-1">
          <span className="o-label">Summary</span>
          <input className="o-input" value={summary} onChange={(e) => setSummary(e.target.value)} autoFocus />
        </label>
        <div className="col-span-2 flex flex-col gap-1">
          <span className="o-label">Due date (IST)</span>
          <div className="flex items-center gap-2">
            <input type="datetime-local" className="o-input flex-1" value={due} onChange={(e) => setDue(e.target.value)} />
            <button className="o-chip hover:bg-gray-300" onClick={() => quick(0)}>Today</button>
            <button className="o-chip hover:bg-gray-300" onClick={() => quick(1)}>Tomorrow</button>
            <button className="o-chip hover:bg-gray-300" onClick={() => quick(7)}>Next week</button>
          </div>
        </div>
        <label className="col-span-2 flex flex-col gap-1">
          <span className="o-label">Note</span>
          <textarea className="o-textarea" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
    </Dialog>
  );
}
