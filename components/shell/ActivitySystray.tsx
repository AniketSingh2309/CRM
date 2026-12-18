"use client";

import Link from "next/link";
import { Clock, Phone, Mail, CalendarDays, CheckSquare, RefreshCw } from "lucide-react";
import { Menu, MenuTrigger, MenuContent } from "@/components/ui/menu";
import type { SystrayActivity } from "@/lib/queries/systray";
import { formatIST, ACTIVITY_STATE_COLOR } from "@/lib/ist";
import type { ActivityType } from "@prisma/client";

const TYPE_ICON: Record<ActivityType, React.ReactNode> = {
  CALL: <Phone size={14} />,
  EMAIL: <Mail size={14} />,
  MEETING: <CalendarDays size={14} />,
  TODO: <CheckSquare size={14} />,
  FOLLOW_UP: <RefreshCw size={14} />,
};

export function ActivitySystray({ activities, badge }: { activities: SystrayActivity[]; badge: number }) {
  const groups: Record<string, SystrayActivity[]> = {};
  for (const a of activities) {
    (groups[a.type] ||= []).push(a);
  }

  return (
    <Menu>
      <MenuTrigger className="relative rounded p-2 hover:bg-white/10 data-[state=open]:bg-white/10">
        <Clock size={18} />
        {badge > 0 && (
          <span
            className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
            style={{ background: "var(--o-danger)" }}
          >
            {badge}
          </span>
        )}
      </MenuTrigger>
      <MenuContent align="end" className="w-80">
        <div className="border-b border-gray-200 px-3 py-2 text-md font-semibold text-gray-800">
          Activities
        </div>
        {activities.length === 0 ? (
          <div className="px-3 py-6 text-center text-sm text-gray-400">No planned activities. 🎉</div>
        ) : (
          <div className="max-h-96 overflow-y-auto py-1">
            {Object.entries(groups).map(([type, items]) => (
              <div key={type} className="mb-1">
                <div className="flex items-center gap-2 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  {TYPE_ICON[type as ActivityType]} {type.replace("_", " ")} ({items.length})
                </div>
                {items.map((a) => (
                  <Link
                    key={a.id}
                    href={`/crm/leads/${a.leadId}`}
                    className="flex items-start gap-2 px-3 py-1.5 hover:bg-gray-100"
                  >
                    <span
                      className="mt-1 h-2 w-2 shrink-0 rounded-full"
                      style={{ background: ACTIVITY_STATE_COLOR[a.state] }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base text-gray-800">{a.summary}</span>
                      <span className="block truncate text-sm text-gray-500">{a.leadName}</span>
                    </span>
                    <span className="shrink-0 text-xs" style={{ color: ACTIVITY_STATE_COLOR[a.state] }}>
                      {formatIST(a.dueDate, "dd MMM")}
                    </span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        )}
      </MenuContent>
    </Menu>
  );
}
