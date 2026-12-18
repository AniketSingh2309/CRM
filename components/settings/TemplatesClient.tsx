"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Plus } from "lucide-react";
import { RichText } from "@/components/ui/RichText";
import { useToast } from "@/components/ui/toast";
import { upsertTemplate, deleteTemplate } from "@/app/actions/settings";
import { Hl } from "@/components/brand/Highlight";

type Template = { id: string; name: string; subject: string; bodyHtml: string };

export function TemplatesClient({ templates }: { templates: Template[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [editing, setEditing] = useState<Template | null>(null);

  return (
    <div className="mx-auto w-full max-w-6xl p-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold tracking-tight text-gray-900">Email <Hl>Templates</Hl></h1>
        <button className="o-btn o-btn-primary" onClick={() => setEditing({ id: "", name: "", subject: "", bodyHtml: "<p></p>" })}>
          <Plus size={14} /> New template
        </button>
      </div>

      <div className="flex flex-col gap-2">
        {templates.map((t) => (
          <div key={t.id} className="o-card flex items-center gap-3 p-3">
            <div className="min-w-0 flex-1">
              <div className="text-md font-medium text-gray-800">{t.name}</div>
              <div className="truncate text-sm text-gray-500">{t.subject}</div>
            </div>
            <button className="o-btn o-btn-ghost" onClick={() => setEditing(t)}>Edit</button>
            <button className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-o-danger" onClick={async () => { if (confirm("Delete template?")) { await deleteTemplate(t.id); router.refresh(); } }}>
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>

      {editing && (
        <Editor
          template={editing}
          onCancel={() => setEditing(null)}
          onSave={async (data) => {
            const res = await upsertTemplate(editing.id || null, data);
            if (!res.ok) toast({ kind: "danger", title: "Failed", message: res.error });
            else { setEditing(null); router.refresh(); }
          }}
        />
      )}
    </div>
  );
}

function Editor({ template, onSave, onCancel }: { template: Template; onSave: (d: { name: string; subject: string; bodyHtml: string }) => void; onCancel: () => void }) {
  const [name, setName] = useState(template.name);
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.bodyHtml);
  return (
    <div className="o-card mt-4 p-4">
      <div className="mb-3 text-md font-semibold text-gray-700">{template.id ? "Edit" : "New"} template</div>
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1"><span className="o-label">Name</span><input className="o-input" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="flex flex-col gap-1"><span className="o-label">Subject</span><input className="o-input" value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
        <div><span className="o-label">Body</span><RichText value={body} onChange={setBody} minHeight={160} /></div>
        <p className="text-sm text-gray-400">Placeholders: {"{{lead.contactName}}"}, {"{{lead.institutionName}}"}, {"{{lead.city}}"}, {"{{lead.name}}"}.</p>
      </div>
      <div className="mt-3 flex gap-2">
        <button className="o-btn o-btn-primary" disabled={!name || !subject} onClick={() => onSave({ name, subject, bodyHtml: body })}>Save</button>
        <button className="o-btn o-btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
