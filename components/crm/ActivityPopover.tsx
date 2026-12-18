"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { ActivityClock } from "@/components/crm/bits";
import { getOpenActivities, markDone } from "@/app/actions/activities";
import { activityState, formatIST, ACTIVITY_STATE_COLOR } from "@/lib/ist";
import type { ActivityState } from "@/lib/ist";
import { Check } from "lucide-react";

type Row = { id: string; type: string; summary: string; dueDate: string; assignedTo: string | null };

export function ActivityPopover({
  leadId,
  state,
  count,
}: {
  leadId: string;
  state: ActivityState;
  count: number;
}) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function load() {
    setLoading(true);
    const data = await getOpenActivities(leadId);
    setRows(data);
    setLoading(false);
  }

  if (state === "none" || count === 0) return null;

  return (
    <Popover
      onOpenChange={(o) => {
        if (o) load();
      }}
    >
      <PopoverTrigger asChild>
        <button onClick={(e) => e.stopPropagation()}>
          <ActivityClock state={state} count={count} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72" align="start">
        <div className="mb-1 text-xs font-semibold uppercase text-gray-400">Activities</div>
        {loading && <div className="py-2 text-sm text-gray-400">Loading…</div>}
        {rows?.length === 0 && <div className="py-2 text-sm text-gray-400">None</div>}
        <div className="flex flex-col gap-1">
          {rows?.map((r) => {
            const s = activityState(r.dueDate);
            return (
              <div key={r.id} className="flex items-start gap-2 rounded px-1 py-1 hover:bg-gray-100">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ background: ACTIVITY_STATE_COLOR[s] }} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-base text-gray-800">{r.summary}</div>
                  <div className="text-xs" style={{ color: ACTIVITY_STATE_COLOR[s] }}>
                    {formatIST(r.dueDate, "dd MMM yyyy")} {r.assignedTo ? `· ${r.assignedTo}` : ""}
                  </div>
                </div>
                <button
                  title="Mark done"
                  className="rounded p-1 text-gray-400 hover:bg-green-50 hover:text-o-success"
                  onClick={async (e) => {
                    e.stopPropagation();
                    await markDone(r.id);
                    setRows((rs) => rs?.filter((x) => x.id !== r.id) ?? null);
                    router.refresh();
                  }}
                >
                  <Check size={15} />
                </button>
              </div>
            );
          })}
        </div>
        <Link href={`/crm/leads/${leadId}`} className="mt-2 block text-sm text-brand-secondary hover:underline">
          Schedule / open lead →
        </Link>
      </PopoverContent>
    </Popover>
  );
}
