import { prisma } from "@/lib/db";
import type { ActivityType } from "@prisma/client";
import { insertEvent } from "@/lib/google/calendar";
import { enqueueSyncJob } from "@/lib/syncQueue";
import { GoogleNotConnectedError } from "@/lib/google/auth";
import { formatIST } from "@/lib/ist";

export type ScheduleActivityArgs = {
  leadId: string;
  type: ActivityType;
  summary: string;
  note?: string;
  dueDate: Date;
  assignedToId: string;
  createdById?: string | null;
  // for CALL/MEETING/FOLLOW_UP, drop a 15-min reminder on the assignee's calendar
  withCalendarReminder?: boolean;
};

export async function scheduleActivity(args: ScheduleActivityArgs) {
  const activity = await prisma.activity.create({
    data: {
      leadId: args.leadId,
      type: args.type,
      summary: args.summary,
      note: args.note,
      dueDate: args.dueDate,
      assignedToId: args.assignedToId,
    },
  });

  await prisma.lead.update({
    where: { id: args.leadId },
    data: { lastActivityAt: new Date() },
  });

  const reminderWanted =
    args.withCalendarReminder &&
    (args.type === "CALL" || args.type === "MEETING" || args.type === "FOLLOW_UP");

  if (reminderWanted) {
    const start = args.dueDate;
    const end = new Date(start.getTime() + 15 * 60_000);
    try {
      const res = await insertEvent(args.assignedToId, {
        summary: `${activityLabel(args.type)}: ${args.summary}`,
        description: args.note || undefined,
        start,
        end,
        addMeet: false,
      });
      // store as a reminder-only Meeting so two-way sync can track it
      await prisma.meeting.create({
        data: {
          leadId: args.leadId,
          organizerId: args.assignedToId,
          title: `${activityLabel(args.type)}: ${args.summary}`,
          start,
          end,
          attendees: [],
          googleEventId: res.eventId,
          googleCalendarId: "primary",
          isReminderOnly: true,
          status: "PLANNED",
        },
      });
    } catch (err) {
      if (err instanceof GoogleNotConnectedError) {
        await enqueueSyncJob(args.assignedToId, "CALENDAR_INSERT", {
          reminderForActivity: activity.id,
        });
      }
    }
  }

  return activity;
}

export async function markActivityDone(
  activityId: string,
  feedback?: string
) {
  const activity = await prisma.activity.update({
    where: { id: activityId },
    data: { doneAt: new Date(), doneFeedback: feedback || null },
  });

  await prisma.message.create({
    data: {
      leadId: activity.leadId,
      authorId: activity.assignedToId,
      type: "SYSTEM",
      body: `<p><b>${activityLabel(activity.type)}</b> done: ${activity.summary}${
        feedback ? ` — ${feedback}` : ""
      }</p>`,
    },
  });

  await prisma.lead.update({
    where: { id: activity.leadId },
    data: { lastActivityAt: new Date() },
  });

  return activity;
}

export function activityLabel(type: ActivityType): string {
  switch (type) {
    case "CALL":
      return "Call";
    case "EMAIL":
      return "Email";
    case "MEETING":
      return "Meeting";
    case "FOLLOW_UP":
      return "Follow-up";
    case "TODO":
    default:
      return "To-Do";
  }
}

export { formatIST };
