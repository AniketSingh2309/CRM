"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { scheduleMeetingAction } from "@/app/actions/meetings";
import { toLocalInputValue, istToUtc } from "@/lib/ist";

export function ScheduleMeetingDialog({
  leadId,
  institutionName,
  defaultAttendees,
  defaultStart,
  open,
  onOpenChange,
}: {
  leadId: string;
  institutionName: string;
  defaultAttendees: string[];
  defaultStart?: Date | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [title, setTitle] = useState(`Meeting – ${institutionName}`);
  const start0 = defaultStart ? new Date(defaultStart) : new Date();
  if (!defaultStart) start0.setHours(start0.getHours() + 1, 0, 0, 0);
  const [startAt, setStartAt] = useState(toLocalInputValue(start0));
  const [duration, setDuration] = useState("45");
  const [attendees, setAttendees] = useState(defaultAttendees.join(", "));
  const [description, setDescription] = useState("");
  const [addMeet, setAddMeet] = useState(true);

  function submit() {
    start(async () => {
      const res = await scheduleMeetingAction({
        leadId,
        title,
        description,
        start: istToUtc(startAt),
        durationMin: Number(duration) || 45,
        attendees: attendees.split(",").map((s) => s.trim()).filter(Boolean),
        addMeet,
      });
      if (!res.ok) {
        toast({ kind: "danger", title: "Failed", message: res.error });
        return;
      }
      toast({ kind: res.warning ? "warning" : "success", title: "Meeting scheduled", message: res.warning });
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Schedule Meeting"
      footer={
        <>
          <button className="o-btn o-btn-primary" disabled={pending} onClick={submit}>Schedule</button>
          <button className="o-btn o-btn-ghost" onClick={() => onOpenChange(false)}>Cancel</button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="col-span-2 flex flex-col gap-1">
          <span className="o-label">Title</span>
          <input className="o-input" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="o-label">Start (IST)</span>
          <input type="datetime-local" className="o-input" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="o-label">Duration (min)</span>
          <input type="number" className="o-input" value={duration} onChange={(e) => setDuration(e.target.value)} />
        </label>
        <label className="col-span-2 flex flex-col gap-1">
          <span className="o-label">Attendees (comma separated)</span>
          <input className="o-input" value={attendees} onChange={(e) => setAttendees(e.target.value)} />
        </label>
        <label className="col-span-2 flex flex-col gap-1">
          <span className="o-label">Description</span>
          <textarea className="o-textarea" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label className="col-span-2 flex items-center gap-2">
          <input type="checkbox" checked={addMeet} onChange={(e) => setAddMeet(e.target.checked)} />
          <span className="text-md text-gray-700">Add Google Meet video link</span>
        </label>
      </div>
    </Dialog>
  );
}
