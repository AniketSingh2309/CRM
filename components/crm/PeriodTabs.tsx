"use client";

import Link from "next/link";
import { EXEC_PERIODS, type ExecPeriod } from "@/lib/periods";

/** Daily / weekly / monthly / quarterly / yearly switch for the executive portal. */
export function PeriodTabs({ current }: { current: ExecPeriod }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-o bg-gray-100 p-1">
      {EXEC_PERIODS.map((p) => {
        const active = p.key === current;
        return (
          <Link
            key={p.key}
            href={`/crm/team?period=${p.key}`}
            scroll={false}
            className={`rounded-[6px] px-3 py-1.5 text-sm font-bold transition ${
              active ? "bg-white text-brand shadow-sm" : "text-gray-500 hover:text-gray-800"
            }`}
          >
            {p.label}
          </Link>
        );
      })}
    </div>
  );
}
