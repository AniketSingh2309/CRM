"use client";

import { cn } from "@/lib/utils";

export function StatusBar({
  stages,
  currentStageId,
  onPick,
}: {
  stages: { id: string; name: string; isWon: boolean }[];
  currentStageId: string;
  onPick: (stageId: string) => void;
}) {
  const currentIdx = stages.findIndex((s) => s.id === currentStageId);
  return (
    <div className="o-statusbar overflow-x-auto">
      {stages.map((s, i) => (
        <button
          key={s.id}
          onClick={() => onPick(s.id)}
          className={cn("o-status-step", i === currentIdx && "active", i < currentIdx && "done")}
        >
          {s.name}
        </button>
      ))}
    </div>
  );
}
