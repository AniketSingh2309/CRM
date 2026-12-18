"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createLead } from "@/app/actions/leads";
import { fx } from "@/lib/fx";
import { useToast } from "@/components/ui/toast";

export function QuickCreate({
  stageId,
  salespeople,
  onClose,
}: {
  stageId: string;
  salespeople: { id: string; name: string | null; email: string }[];
  onClose: () => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [f, setF] = useState({ institutionName: "", contactName: "", email: "", phone: "", expectedRevenue: "" });

  function set<K extends keyof typeof f>(k: K, v: string) {
    setF((p) => ({ ...p, [k]: v }));
  }

  function submit(edit: boolean) {
    if (!f.institutionName.trim()) return;
    start(async () => {
      const res = await createLead({
        institutionName: f.institutionName,
        contactName: f.contactName || undefined,
        email: f.email || undefined,
        phone: f.phone || undefined,
        expectedRevenue: f.expectedRevenue ? Number(f.expectedRevenue) : 0,
        stageId,
      });
      if (!res.ok) {
        toast({ kind: "danger", title: "Failed", message: res.error });
        return;
      }
      fx.create();
      if (edit && res.data) router.push(`/crm/leads/${res.data.id}`);
      else {
        setF({ institutionName: "", contactName: "", email: "", phone: "", expectedRevenue: "" });
        router.refresh();
      }
    });
  }

  return (
    <div className="o-card p-2">
      <input autoFocus className="o-input mb-1.5" placeholder="Institution name *" value={f.institutionName} onChange={(e) => set("institutionName", e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit(false)} />
      <input className="o-input mb-1.5" placeholder="Contact" value={f.contactName} onChange={(e) => set("contactName", e.target.value)} />
      <input className="o-input mb-1.5" placeholder="Email" value={f.email} onChange={(e) => set("email", e.target.value)} />
      <input className="o-input mb-1.5" placeholder="Phone" value={f.phone} onChange={(e) => set("phone", e.target.value)} />
      <input className="o-input mb-2" placeholder="Expected revenue (₹)" type="number" value={f.expectedRevenue} onChange={(e) => set("expectedRevenue", e.target.value)} />
      <div className="flex gap-1">
        <button className="o-btn o-btn-primary" disabled={pending || !f.institutionName.trim()} onClick={() => submit(false)}>Add</button>
        <button className="o-btn o-btn-secondary" disabled={pending || !f.institutionName.trim()} onClick={() => submit(true)}>Edit</button>
        <button className="o-btn o-btn-ghost" onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}
