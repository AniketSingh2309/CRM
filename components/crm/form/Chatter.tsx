"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  MessageSquare, StickyNote, Clock, Paperclip, Users, Check, Pencil, X,
  Mail, Phone, CalendarClock, ArrowRight, ChevronDown,
} from "lucide-react";
import { RichText } from "@/components/ui/RichText";
import { Avatar } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/toast";
import { postNote, toggleFollower } from "@/app/actions/chatter";
import { markDone, cancelActivity } from "@/app/actions/activities";
import { formatIST, activityState, ACTIVITY_STATE_COLOR } from "@/lib/ist";
import { cn } from "@/lib/utils";
import type { LeadDetail } from "@/lib/leads/detail";

type TrackVal = { field: string; label: string; oldValue: string | null; newValue: string | null };

export function Chatter({
  detail,
  meId,
  onSendEmail,
  onScheduleActivity,
}: {
  detail: LeadDetail;
  meId: string;
  onSendEmail: () => void;
  onScheduleActivity: () => void;
}) {
  const { lead } = detail;
  const router = useRouter();
  const { toast } = useToast();
  const [tab, setTab] = useState<"none" | "note">("none");
  const [note, setNote] = useState("<p></p>");
  const [pending, start] = useTransition();

  const following = lead.followers.some((f) => f.userId === meId);
  const attachmentCount = lead.messages.reduce(
    (n, m) => n + ((m.attachments as unknown[])?.length || 0),
    0
  );
  const plannedActivities = lead.activities.filter((a) => !a.doneAt);

  function submitNote() {
    start(async () => {
      const res = await postNote(lead.id, note);
      if (!res.ok) return toast({ kind: "danger", title: "Failed", message: res.error });
      setNote("<p></p>");
      setTab("none");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col">
      {/* action buttons */}
      <div className="flex items-center gap-1 border-b border-gray-200 pb-2">
        <button className="o-btn o-btn-ghost" onClick={onSendEmail}>
          <MessageSquare size={14} /> Send message
        </button>
        <button className={cn("o-btn o-btn-ghost", tab === "note" && "bg-gray-200")} onClick={() => setTab(tab === "note" ? "none" : "note")}>
          <StickyNote size={14} /> Log note
        </button>
        <button className="o-btn o-btn-ghost" onClick={onScheduleActivity}>
          <Clock size={14} /> Activities
        </button>
        <div className="ml-auto flex items-center gap-2 text-gray-500">
          {attachmentCount > 0 && (
            <span className="flex items-center gap-0.5 text-sm"><Paperclip size={14} /> {attachmentCount}</span>
          )}
          <button
            className="flex items-center gap-1 rounded px-1.5 py-1 text-sm hover:bg-gray-100"
            onClick={async () => {
              await toggleFollower(lead.id);
              router.refresh();
            }}
            title={following ? "Unfollow" : "Follow"}
          >
            <Users size={15} className={following ? "text-brand" : ""} /> {lead.followers.length}
          </button>
          <span className="flex -space-x-1.5">
            {lead.followers.slice(0, 4).map((f) => (
              <Avatar key={f.id} name={f.user.name} email={f.user.email} image={f.user.image} color={f.user.color} size={20} />
            ))}
          </span>
        </div>
      </div>

      {/* note composer */}
      {tab === "note" && (
        <div className="py-2">
          <RichText value={note} onChange={setNote} placeholder="Log an internal note…" minHeight={70} />
          <div className="mt-1 flex gap-1">
            <button className="o-btn o-btn-primary" disabled={pending} onClick={submitNote}>Log</button>
            <button className="o-btn o-btn-ghost" onClick={() => setTab("none")}>Cancel</button>
          </div>
        </div>
      )}

      {/* planned activities */}
      {plannedActivities.length > 0 && (
        <div className="my-2 rounded-o border border-gray-200 bg-gray-100/60 p-2">
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Planned activities</div>
          <div className="flex flex-col gap-1.5">
            {plannedActivities.map((a) => {
              const s = activityState(a.dueDate);
              return (
                <div key={a.id} className="flex items-center gap-2 rounded bg-white px-2 py-1.5">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: ACTIVITY_STATE_COLOR[s] }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-base text-gray-800">
                      <b>{a.type.replace("_", " ")}:</b> {a.summary}
                    </div>
                    <div className="text-xs" style={{ color: ACTIVITY_STATE_COLOR[s] }}>
                      {formatIST(a.dueDate, "dd MMM yyyy")} · {a.assignedTo?.name || a.assignedTo?.email || "—"}
                    </div>
                  </div>
                  <button
                    className="rounded p-1 text-gray-400 hover:bg-green-50 hover:text-o-success"
                    title="Mark done"
                    onClick={async () => {
                      const fb = prompt("Feedback (optional):") ?? undefined;
                      await markDone(a.id, fb);
                      router.refresh();
                    }}
                  >
                    <Check size={15} />
                  </button>
                  <button className="rounded p-1 text-gray-400 hover:bg-gray-100" title="Edit" onClick={onScheduleActivity}>
                    <Pencil size={14} />
                  </button>
                  <button
                    className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-o-danger"
                    title="Cancel"
                    onClick={async () => {
                      await cancelActivity(a.id);
                      router.refresh();
                    }}
                  >
                    <X size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* timeline */}
      <div className="flex flex-col">
        {lead.messages.length === 0 && (
          <div className="py-8 text-center text-sm text-gray-400">No messages yet.</div>
        )}
        {lead.messages.map((m) => (
          <MessageItem key={m.id} m={m} />
        ))}
      </div>
    </div>
  );
}

function MessageItem({ m }: { m: LeadDetail["lead"]["messages"][number] }) {
  const [expanded, setExpanded] = useState(m.type !== "EMAIL_IN");
  const tracking = (m.trackingValues as unknown as TrackVal[]) || [];

  const icon =
    m.type === "EMAIL_OUT" || m.type === "EMAIL_IN" ? <Mail size={13} /> :
    m.type === "CALL" ? <Phone size={13} /> :
    m.type === "MEETING" ? <CalendarClock size={13} /> : null;

  if (m.type === "SYSTEM" && tracking.length > 0) {
    return (
      <div className="flex items-start gap-2 py-1.5 pl-1 text-sm text-gray-500">
        <span className="mt-1 h-1.5 w-1.5 rounded-full bg-gray-300" />
        <div className="flex-1">
          {tracking.map((t, i) => (
            <div key={i} className="flex items-center gap-1">
              <span className="font-medium text-gray-600">{t.label}:</span>
              <span className="text-gray-400">{fmtVal(t.field, t.oldValue)}</span>
              <ArrowRight size={11} />
              <span className="text-gray-700">{fmtVal(t.field, t.newValue)}</span>
            </div>
          ))}
          <span className="text-xs text-gray-400">{formatIST(m.createdAt)}</span>
        </div>
      </div>
    );
  }

  if (m.type === "SYSTEM") {
    return (
      <div className="flex items-start gap-2 py-1.5 pl-1 text-sm text-gray-500">
        <span className="mt-1 h-1.5 w-1.5 rounded-full bg-gray-300" />
        <div className="flex-1">
          <span dangerouslySetInnerHTML={{ __html: m.body }} />
          <span className="ml-1 text-xs text-gray-400">{formatIST(m.createdAt)}</span>
        </div>
      </div>
    );
  }

  const isEmail = m.type === "EMAIL_OUT" || m.type === "EMAIL_IN";

  return (
    <div className="flex gap-2 border-b border-gray-100 py-2.5">
      {m.author ? (
        <Avatar name={m.author.name} email={m.author.email} image={m.author.image} color={m.author.color} size={30} />
      ) : (
        <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-gray-300 text-white">
          <Mail size={15} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-sm">
          <span className="font-semibold text-gray-800">
            {m.author?.name || m.author?.email || m.fromEmail || "External"}
          </span>
          {icon && <span className="text-gray-400">{icon}</span>}
          {m.type === "EMAIL_IN" && <span className="o-pill bg-gray-200 text-gray-600">Received</span>}
          {m.type === "EMAIL_OUT" && <span className="o-pill bg-gray-200 text-gray-600">Sent</span>}
          <span className="ml-auto text-xs text-gray-400">{formatIST(m.createdAt)}</span>
        </div>
        {isEmail && m.subject && (
          <button className="mt-0.5 flex items-center gap-1 text-base font-medium text-gray-700" onClick={() => setExpanded((e) => !e)}>
            {m.subject} <ChevronDown size={13} className={cn("transition", expanded && "rotate-180")} />
          </button>
        )}
        {isEmail && (
          <div className="text-xs text-gray-400">
            {m.fromEmail && <span>from {m.fromEmail} </span>}
            {m.toEmails.length > 0 && <span>to {m.toEmails.join(", ")}</span>}
          </div>
        )}
        {expanded && (
          <div className="chatter-html mt-1 text-base text-gray-700" dangerouslySetInnerHTML={{ __html: m.body }} />
        )}
        {(m.attachments as unknown[])?.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {(m.attachments as { filename: string }[]).map((a, i) => (
              <span key={i} className="o-chip"><Paperclip size={11} /> {a.filename}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function fmtVal(field: string, v: string | null) {
  if (!v) return "—";
  if (field === "calledOn" || field === "meetingOn") return formatIST(v, "dd MMM yyyy, HH:mm");
  return v;
}
