"use client";

import { Star, Clock } from "lucide-react";
import { tagStyle } from "@/lib/utils";
import { ACTIVITY_STATE_COLOR, type ActivityState } from "@/lib/ist";
import { cn } from "@/lib/utils";

export function PriorityStars({
  value,
  onChange,
  size = 14,
}: {
  value: number;
  onChange?: (v: number) => void;
  size?: number;
}) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3].map((i) => (
        <button
          key={i}
          type="button"
          disabled={!onChange}
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onChange?.(value === i ? i - 1 : i);
          }}
          className={cn(!onChange && "cursor-default")}
          title={`Priority ${i}`}
        >
          <Star
            size={size}
            style={{ color: i <= value ? "var(--o-star)" : "#D8DADD" }}
            fill={i <= value ? "var(--o-star)" : "none"}
          />
        </button>
      ))}
    </span>
  );
}

export function TagPill({ name, color }: { name: string; color: number }) {
  return (
    <span className="o-pill" style={tagStyle(color)}>
      {name}
    </span>
  );
}

export function ActivityClock({ state, count }: { state: ActivityState; count: number }) {
  if (state === "none" || count === 0) return null;
  return (
    <span className="inline-flex items-center" title={`${count} activity(ies) — ${state}`}>
      <Clock size={15} style={{ color: ACTIVITY_STATE_COLOR[state] }} />
    </span>
  );
}

export function ActivityProgressBar({
  progress,
  onSegment,
}: {
  progress: { planned: number; today: number; overdue: number; none: number };
  onSegment?: (s: ActivityState) => void;
}) {
  const total = progress.planned + progress.today + progress.overdue + progress.none || 1;
  const segs: { key: ActivityState; n: number; color: string }[] = [
    { key: "planned", n: progress.planned, color: ACTIVITY_STATE_COLOR.planned },
    { key: "today", n: progress.today, color: ACTIVITY_STATE_COLOR.today },
    { key: "overdue", n: progress.overdue, color: ACTIVITY_STATE_COLOR.overdue },
    { key: "none", n: progress.none, color: "#D8DADD" },
  ];
  return (
    <div className="flex h-1 w-full overflow-hidden rounded-full">
      {segs.map((s) =>
        s.n > 0 ? (
          <button
            key={s.key}
            onClick={() => onSegment?.(s.key)}
            style={{ width: `${(s.n / total) * 100}%`, background: s.color }}
            title={`${s.n} ${s.key}`}
            className="h-full"
          />
        ) : null
      )}
    </div>
  );
}
