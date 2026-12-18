"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Plus } from "lucide-react";
import { ODOO_COLORS } from "@/lib/utils";
import { TagPill } from "@/components/crm/bits";
import { createTag, updateTag, deleteTag } from "@/app/actions/settings";
import { Hl } from "@/components/brand/Highlight";
import { useToast } from "@/components/ui/toast";

type Tag = { id: string; name: string; color: number };

export function TagsClient({ tags: initial }: { tags: Tag[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [color, setColor] = useState(1);

  return (
    <div className="mx-auto w-full max-w-6xl p-6">
      <h1 className="mb-4 text-xl font-bold tracking-tight text-gray-900">Category <Hl>Tags</Hl></h1>

      <div className="o-card mb-4 p-3">
        <div className="mb-2 flex items-center gap-2">
          <input className="o-input max-w-xs" placeholder="New tag name" value={name} onChange={(e) => setName(e.target.value)} />
          <ColorPicker value={color} onChange={setColor} />
          <button
            className="o-btn o-btn-primary"
            disabled={!name.trim()}
            onClick={async () => {
              const res = await createTag(name.trim(), color);
              if (!res.ok) toast({ kind: "danger", title: "Failed", message: res.error });
              else { setName(""); router.refresh(); }
            }}
          >
            <Plus size={14} /> Add
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {initial.map((t) => (
          <TagRow key={t.id} tag={t} onChange={async (d) => { await updateTag(t.id, d); router.refresh(); }} onDelete={async () => { await deleteTag(t.id); router.refresh(); }} />
        ))}
      </div>
    </div>
  );
}

function TagRow({ tag, onChange, onDelete }: { tag: Tag; onChange: (d: { name?: string; color?: number }) => void; onDelete: () => void }) {
  const [name, setName] = useState(tag.name);
  return (
    <div className="o-card flex items-center gap-3 p-2.5">
      <TagPill name={tag.name} color={tag.color} />
      <input className="o-field flex-1" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name !== tag.name && onChange({ name })} />
      <ColorPicker value={tag.color} onChange={(c) => onChange({ color: c })} />
      <button className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-o-danger" onClick={onDelete}><Trash2 size={15} /></button>
    </div>
  );
}

function ColorPicker({ value, onChange }: { value: number; onChange: (c: number) => void }) {
  return (
    <div className="flex items-center gap-1">
      {ODOO_COLORS.map((c, i) =>
        i === 0 ? null : (
          <button
            key={i}
            onClick={() => onChange(i)}
            className={`h-5 w-5 rounded-full ${value === i ? "ring-2 ring-offset-1 ring-gray-500" : ""}`}
            style={{ background: c }}
            title={`Color ${i}`}
          />
        )
      )}
    </div>
  );
}
