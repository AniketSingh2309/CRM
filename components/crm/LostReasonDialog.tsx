"use client";

import { useState, useTransition } from "react";
import { Dialog } from "@/components/ui/dialog";
import { markLeadLost } from "@/app/actions/leads";
import { fx, originOf, type FxOrigin } from "@/lib/fx";
import { useToast } from "@/components/ui/toast";
import { useRouter } from "next/navigation";

const COMMON = [
  "Budget not approved",
  "Chose a competitor",
  "No response / went cold",
  "Not the right time",
  "Requirement cancelled",
];

export function LostReasonDialog({
  leadId,
  open,
  onOpenChange,
  onDone,
}: {
  leadId: string | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onDone?: () => void;
}) {
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const { toast } = useToast();
  const router = useRouter();

  function submit(origin?: FxOrigin) {
    if (!leadId) return;
    start(async () => {
      const res = await markLeadLost(leadId, reason);
      if (!res.ok) {
        toast({ kind: "danger", title: "Failed", message: res.error });
        return;
      }
      fx.lost(origin);
      toast({ title: "Marked as lost" });
      onOpenChange(false);
      setReason("");
      onDone?.();
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Mark Lost"
      size="sm"
      footer={
        <>
          <button className="o-btn o-btn-danger" disabled={pending} onClick={(e) => submit(originOf(e.currentTarget))}>
            Mark Lost
          </button>
          <button className="o-btn o-btn-ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </button>
        </>
      }
    >
      <label className="o-label">Lost Reason</label>
      <input
        className="o-input mt-1"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Why was this lost?"
        autoFocus
      />
      <div className="mt-2 flex flex-wrap gap-1.5">
        {COMMON.map((c) => (
          <button key={c} className="o-chip hover:bg-gray-300" onClick={() => setReason(c)}>
            {c}
          </button>
        ))}
      </div>
    </Dialog>
  );
}
