"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Check } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { TagPill } from "@/components/crm/bits";
import { setLeadTags } from "@/app/actions/leads";

export function TagEditor({
  leadId,
  value,
  allTags,
}: {
  leadId: string;
  value: { id: string; name: string; color: number }[];
  allTags: { id: string; name: string; color: number }[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(value.map((t) => t.id));

  async function toggle(id: string) {
    const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
    setSelected(next);
    await setLeadTags(leadId, next);
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      {allTags.filter((t) => selected.includes(t.id)).map((t) => (
        <TagPill key={t.id} name={t.name} color={t.color} />
      ))}
      <Popover>
        <PopoverTrigger asChild>
          <button className="o-chip hover:bg-gray-300"><Plus size={12} /> Tags</button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-56">
          <div className="max-h-60 overflow-y-auto">
            {allTags.map((t) => (
              <button
                key={t.id}
                className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left hover:bg-gray-100"
                onClick={() => toggle(t.id)}
              >
                <TagPill name={t.name} color={t.color} />
                {selected.includes(t.id) && <Check size={14} className="text-brand-secondary" />}
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
