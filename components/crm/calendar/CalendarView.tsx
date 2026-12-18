"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import type { EventClickArg, DateSelectArg } from "@fullcalendar/core";
import { ScheduleMeetingDialog } from "@/components/crm/form/ScheduleMeetingDialog";
import { APP_TZ } from "@/lib/ist";
import { Hl } from "@/components/brand/Highlight";

export type CalEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  kind: "meeting" | "activity" | "busy";
  activityType?: string;
  leadId?: string;
  meetLink?: string | null;
};

// Vivid palette — meetings violet, activities colored by their type, Google grey.
const EVENT_COLOR: Record<string, { bg: string; text: string }> = {
  meeting: { bg: "#15367A", text: "#fff" },
  CALL: { bg: "#0EA5E9", text: "#fff" },
  EMAIL: { bg: "#EC4899", text: "#fff" },
  MEETING: { bg: "#F59E0B", text: "#fff" },
  TODO: { bg: "#10B981", text: "#fff" },
  FOLLOW_UP: { bg: "#14B8A6", text: "#fff" },
  busy: { bg: "#CBD0E0", text: "#3A3F55" },
};

function colorFor(e: CalEvent) {
  if (e.kind === "meeting") return EVENT_COLOR.meeting;
  if (e.kind === "busy") return EVENT_COLOR.busy;
  return EVENT_COLOR[e.activityType || "TODO"] || EVENT_COLOR.TODO;
}

export function CalendarView({
  events,
  leads,
}: {
  events: CalEvent[];
  leads: { id: string; name: string; institutionName: string; email: string | null }[];
}) {
  const router = useRouter();
  const [meetOpen, setMeetOpen] = useState(false);
  const [presetStart, setPresetStart] = useState<Date | null>(null);
  const [leadId, setLeadId] = useState<string>(leads[0]?.id || "");

  const fcEvents = events.map((e) => {
    const c = colorFor(e);
    return {
      id: e.id,
      title: e.title,
      start: e.start,
      end: e.end,
      backgroundColor: c.bg,
      borderColor: c.bg,
      textColor: c.text,
      editable: e.kind === "meeting",
      extendedProps: { kind: e.kind, leadId: e.leadId, meetLink: e.meetLink },
    };
  });

  function onEventClick(arg: EventClickArg) {
    const leadId = arg.event.extendedProps.leadId as string | undefined;
    if (leadId) router.push(`/crm/leads/${leadId}`);
  }

  function onSelect(arg: DateSelectArg) {
    setPresetStart(arg.start);
    setMeetOpen(true);
  }

  const selectedLead = leads.find((l) => l.id === leadId);

  return (
    <div className="h-full overflow-auto p-4" style={{ background: "var(--o-lavender)" }}>
      <h1 className="mb-3 text-2xl font-bold tracking-tight text-gray-900">
        Your <Hl>schedule</Hl>, in colour.
      </h1>
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="flex items-center gap-1"><Dot c="#15367A" /> Meeting</span>
        <span className="flex items-center gap-1"><Dot c="#0EA5E9" /> Call</span>
        <span className="flex items-center gap-1"><Dot c="#EC4899" /> Email</span>
        <span className="flex items-center gap-1"><Dot c="#F59E0B" /> Meeting activity</span>
        <span className="flex items-center gap-1"><Dot c="#10B981" /> To-Do</span>
        <span className="flex items-center gap-1"><Dot c="#14B8A6" /> Follow-up</span>
        <span className="flex items-center gap-1"><Dot c="#CBD0E0" /> Google (busy)</span>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-gray-500">New meeting for:</span>
          <select className="o-select w-56" value={leadId} onChange={(e) => setLeadId(e.target.value)}>
            {leads.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </div>
      </div>
      <div className="o-card bg-white p-3">
      <FullCalendar
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
        initialView="timeGridWeek"
        headerToolbar={{ left: "prev,next today", center: "title", right: "dayGridMonth,timeGridWeek,timeGridDay" }}
        timeZone={APP_TZ}
        selectable
        selectMirror
        nowIndicator
        expandRows
        height="auto"
        dayMaxEvents={false}
        dayMaxEventRows={false}
        slotEventOverlap={false}
        eventMinHeight={28}
        displayEventEnd
        slotMinTime="07:00:00"
        slotMaxTime="21:00:00"
        allDaySlot={false}
        eventTimeFormat={{ hour: "2-digit", minute: "2-digit", hour12: false }}
        events={fcEvents}
        eventClick={onEventClick}
        select={onSelect}
        eventContent={renderEvent}
      />
      </div>

      {selectedLead && (
        <ScheduleMeetingDialog
          leadId={selectedLead.id}
          institutionName={selectedLead.institutionName}
          defaultAttendees={[selectedLead.email].filter(Boolean) as string[]}
          defaultStart={presetStart}
          open={meetOpen}
          onOpenChange={(o) => {
            setMeetOpen(o);
            if (!o) setPresetStart(null);
          }}
          key={presetStart?.toISOString() || "new"}
        />
      )}
    </div>
  );
}

function Dot({ c }: { c: string }) {
  return <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: c }} />;
}

function renderEvent(arg: { timeText: string; event: { title: string; extendedProps: Record<string, unknown> } }) {
  const hasMeet = !!arg.event.extendedProps.meetLink;
  return (
    <div className="flex flex-col gap-0.5 px-0.5 py-0.5 leading-tight">
      <div className="flex items-center gap-1 text-[10px] font-semibold opacity-90">
        {arg.timeText}
        {hasMeet && <span title="Google Meet">🎥</span>}
      </div>
      <div className="whitespace-normal break-words text-[11px] font-semibold">{arg.event.title}</div>
    </div>
  );
}
