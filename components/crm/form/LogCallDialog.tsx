"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { logCallAction } from "@/app/actions/calls";
import { toLocalInputValue, istToUtc } from "@/lib/ist";

const OUTCOMES = [
  ["CONNECTED", "Connected"],
  ["NO_ANSWER", "No answer"],
  ["BUSY", "Busy"],
  ["CALLBACK", "Callback"],
  ["WRONG_NUMBER", "Wrong number"],
] as const;

export function LogCallDialog({
  leadId,
  open,
  onOpenChange,
}: {
  leadId: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [calledAt, setCalledAt] = useState(toLocalInputValue(new Date()));
  const [duration, setDuration] = useState("5");
  const [outcome, setOutcome] = useState("CONNECTED");
  const [summary, setSummary] = useState("");
  const [followUp, setFollowUp] = useState(false);
  const [followUpAt, setFollowUpAt] = useState(toLocalInputValue(new Date(Date.now() + 2 * 86400000)));

  function submit() {
    start(async () => {
      const res = await logCallAction({
        leadId,
        calledAt: istToUtc(calledAt),
        durationMin: Number(duration) || 0,
        outcome,
        summary,
        followUpAt: followUp ? istToUtc(followUpAt) : null,
      });
      if (!res.ok) {
        toast({ kind: "danger", title: "Failed", message: res.error });
        return;
      }
      toast({ title: "Call logged", message: res.warning });
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Log Call"
      footer={
        <>
          <button className="o-btn o-btn-primary" disabled={pending} onClick={submit}>Log</button>
          <button className="o-btn o-btn-ghost" onClick={() => onOpenChange(false)}>Cancel</button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className="o-label">Called at (IST)</span>
          <input type="datetime-local" className="o-input" value={calledAt} onChange={(e) => setCalledAt(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="o-label">Duration (min)</span>
          <input type="number" className="o-input" value={duration} onChange={(e) => setDuration(e.target.value)} />
        </label>
        <label className="col-span-2 flex flex-col gap-1">
          <span className="o-label">Outcome</span>
          <select className="o-select" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
            {OUTCOMES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="col-span-2 flex flex-col gap-1">
          <span className="o-label">Summary</span>
          <textarea className="o-textarea" rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} />
        </label>
        <label className="col-span-2 flex items-center gap-2">
          <input type="checkbox" checked={followUp} onChange={(e) => setFollowUp(e.target.checked)} />
          <span className="text-md text-gray-700">Schedule a follow-up (adds a Google Calendar reminder)</span>
        </label>
        {followUp && (
          <label className="col-span-2 flex flex-col gap-1">
            <span className="o-label">Follow-up at (IST)</span>
            <input type="datetime-local" className="o-input" value={followUpAt} onChange={(e) => setFollowUpAt(e.target.value)} />
          </label>
        )}
      </div>
    </Dialog>
  );
}
