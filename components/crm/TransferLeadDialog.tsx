"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { transferLead } from "@/app/actions/leads";

type Person = { id: string; name: string | null; email: string };

export function TransferLeadDialog({
  leadId,
  currentOwnerId,
  salespeople,
  open,
  onOpenChange,
}: {
  leadId: string;
  currentOwnerId: string | null;
  salespeople: Person[];
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [toUserId, setToUserId] = useState("");

  const options = salespeople.filter((u) => u.id !== currentOwnerId);

  function submit() {
    if (!toUserId) return;
    start(async () => {
      const res = await transferLead(leadId, toUserId);
      if (!res.ok) {
        toast({ kind: "danger", title: "Transfer failed", message: res.error });
        return;
      }
      const name = salespeople.find((u) => u.id === toUserId);
      toast({ title: `Transferred to ${name?.name || name?.email || "user"}` });
      onOpenChange(false);
      setToUserId("");
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Transfer lead"
      size="sm"
      footer={
        <>
          <button className="o-btn o-btn-primary" disabled={pending || !toUserId} onClick={submit}>
            <ArrowRightLeft size={14} /> {pending ? "Transferring…" : "Transfer"}
          </button>
          <button className="o-btn o-btn-ghost" onClick={() => onOpenChange(false)}>Cancel</button>
        </>
      }
    >
      <label className="o-label">Assign this lead to</label>
      <select className="o-select mt-1" value={toUserId} onChange={(e) => setToUserId(e.target.value)} autoFocus>
        <option value="">Select a person…</option>
        {options.map((u) => (
          <option key={u.id} value={u.id}>{u.name || u.email}</option>
        ))}
      </select>
      <p className="mt-2 text-sm font-medium text-gray-500">
        The lead moves to their pipeline and is tagged <b>Transferred</b> so they know it came from you.
      </p>
    </Dialog>
  );
}
