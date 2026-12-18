import { prisma } from "@/lib/db";
import type { CallOutcome } from "@prisma/client";
import { insertEvent } from "@/lib/google/calendar";
import { GoogleNotConnectedError } from "@/lib/google/auth";
import { enqueueSyncJob } from "@/lib/syncQueue";
import { scheduleActivity } from "./activity";
import { formatIST } from "@/lib/ist";

export type LogCallArgs = {
  leadId: string;
  calledById: string;
  calledAt: Date;
  durationMin: number;
  outcome: CallOutcome;
  summary?: string;
  followUpAt?: Date | null;
};

const OUTCOME_LABEL: Record<CallOutcome, string> = {
  CONNECTED: "Connected",
  NO_ANSWER: "No answer",
  BUSY: "Busy",
  CALLBACK: "Callback requested",
  WRONG_NUMBER: "Wrong number",
};

export async function logCall(args: LogCallArgs) {
  const lead = await prisma.lead.findUniqueOrThrow({ where: { id: args.leadId } });

  const call = await prisma.callLog.create({
    data: {
      leadId: args.leadId,
      calledById: args.calledById,
      calledAt: args.calledAt,
      durationMin: args.durationMin,
      outcome: args.outcome,
      summary: args.summary,
    },
  });

  await prisma.lead.update({
    where: { id: args.leadId },
    data: {
      calledOn: args.calledAt,
      calledById: args.calledById,
      lastActivityAt: new Date(),
    },
  });

  await prisma.message.create({
    data: {
      leadId: args.leadId,
      authorId: args.calledById,
      type: "CALL",
      subject: `Call — ${OUTCOME_LABEL[args.outcome]}`,
      body: `<p><b>${OUTCOME_LABEL[args.outcome]}</b> · ${args.durationMin} min · ${formatIST(
        args.calledAt
      )} (IST)${args.summary ? `<br/>${escapeHtml(args.summary)}` : ""}</p>`,
    },
  });

  let googleOk = true;
  if (args.followUpAt) {
    // follow-up activity
    await scheduleActivity({
      leadId: args.leadId,
      type: "FOLLOW_UP",
      summary: `Follow-up call: ${lead.institutionName}`,
      dueDate: args.followUpAt,
      assignedToId: args.calledById,
      withCalendarReminder: false,
    });

    // explicit calendar event for the follow-up call
    const start = args.followUpAt;
    const end = new Date(start.getTime() + 30 * 60_000);
    try {
      const res = await insertEvent(args.calledById, {
        summary: `Follow-up call: ${lead.institutionName}`,
        description: args.summary || undefined,
        start,
        end,
        addMeet: false,
      });
      await prisma.meeting.create({
        data: {
          leadId: args.leadId,
          organizerId: args.calledById,
          title: `Follow-up call: ${lead.institutionName}`,
          start,
          end,
          attendees: [],
          googleEventId: res.eventId,
          isReminderOnly: true,
          status: "PLANNED",
        },
      });
    } catch (err) {
      googleOk = false;
      if (err instanceof GoogleNotConnectedError) {
        await enqueueSyncJob(args.calledById, "CALENDAR_INSERT", { followUpCallLeadId: args.leadId, at: start.toISOString() });
      }
    }
  }

  return { call, googleOk };
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
