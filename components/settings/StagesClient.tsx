"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Trophy, FoldVertical, Trash2, Plus } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { reorderStages, updateStage, deleteStage, createStage } from "@/app/actions/settings";
import { Hl } from "@/components/brand/Highlight";

type Stage = { id: string; name: string; sequence: number; isWon: boolean; isFolded: boolean; requirements: string | null };

export function StagesClient({ stages: initial, pipelineId }: { stages: Stage[]; pipelineId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [stages, setStages] = useState(initial);
  const [newName, setNewName] = useState("");
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  async function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const oldIdx = stages.findIndex((s) => s.id === e.active.id);
    const newIdx = stages.findIndex((s) => s.id === e.over!.id);
    const next = arrayMove(stages, oldIdx, newIdx);
    setStages(next);
    await reorderStages(next.map((s) => s.id));
    router.refresh();
  }

  return (
    <div className="mx-auto w-full max-w-6xl p-6">
      <h1 className="mb-4 text-xl font-bold tracking-tight text-gray-900">Pipeline <Hl>Stages</Hl></h1>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={stages.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-2">
            {stages.map((s) => (
              <StageRow
                key={s.id}
                stage={s}
                onChange={async (data) => { await updateStage(s.id, data); router.refresh(); }}
                onDelete={async () => {
                  if (!confirm(`Delete "${s.name}"?`)) return;
                  const res = await deleteStage(s.id);
                  if (!res.ok) toast({ kind: "danger", title: "Cannot delete", message: res.error });
                  else router.refresh();
                }}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <div className="mt-4 flex gap-2">
        <input className="o-input max-w-xs" placeholder="New stage name" value={newName} onChange={(e) => setNewName(e.target.value)} />
        <button
          className="o-btn o-btn-primary"
          disabled={!newName.trim()}
          onClick={async () => {
            const res = await createStage(pipelineId, newName.trim());
            if (!res.ok) { toast({ kind: "danger", title: "Cannot add stage", message: res.error }); return; }
            setNewName("");
            router.refresh();
          }}
        >
          <Plus size={14} /> Add Stage
        </button>
      </div>
    </div>
  );
}

function StageRow({
  stage, onChange, onDelete,
}: {
  stage: Stage;
  onChange: (data: { name?: string; isWon?: boolean; isFolded?: boolean }) => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: stage.id });
  const [name, setName] = useState(stage.name);
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`o-card flex items-center gap-2 p-2.5 ${isDragging ? "opacity-60 shadow-card-hover" : ""}`}
    >
      <button {...attributes} {...listeners} className="cursor-grab text-gray-400 hover:text-gray-600">
        <GripVertical size={16} />
      </button>
      <input
        className="o-field flex-1 font-medium"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => name !== stage.name && onChange({ name })}
      />
      <button
        className={`o-chip ${stage.isWon ? "!bg-green-100 text-o-success" : ""}`}
        title="Mark as Won stage"
        onClick={() => onChange({ isWon: !stage.isWon })}
      >
        <Trophy size={13} /> Won
      </button>
      <button
        className={`o-chip ${stage.isFolded ? "!bg-brand/10 text-brand" : ""}`}
        title="Folded by default"
        onClick={() => onChange({ isFolded: !stage.isFolded })}
      >
        <FoldVertical size={13} /> Fold
      </button>
      <button className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-o-danger" onClick={onDelete}>
        <Trash2 size={15} />
      </button>
    </div>
  );
}
