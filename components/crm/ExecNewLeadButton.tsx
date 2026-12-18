"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { NewLeadDialog } from "@/components/crm/NewLeadDialog";

/**
 * "New lead" entry point for the executive portal. CEO/COO create a lead and
 * assign it to any salesperson straight from the New Lead dialog.
 */
export function ExecNewLeadButton({
  stages,
  salespeople,
}: {
  stages: { id: string; name: string }[];
  salespeople: { id: string; name: string | null; email: string }[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="o-btn o-btn-primary" onClick={() => setOpen(true)}>
        <Plus size={15} /> New lead
      </button>
      <NewLeadDialog open={open} onOpenChange={setOpen} stages={stages} salespeople={salespeople} />
    </>
  );
}
