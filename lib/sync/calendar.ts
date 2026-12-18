import { prisma } from "@/lib/db";
import { listEvents } from "@/lib/google/calendar";
import { refreshLeadMeetingOn } from "@/lib/services/meeting";
import { GoogleNotConnectedError } from "@/lib/google/auth";
import { formatIST } from "@/lib/ist";

/**
 * Two-way calendar sync: pull changes from Google for events linked to CRM
 * meetings. Updates moved/cancelled meetings and posts a system message.
 * Returns the number of meetings updated.
 */
export async function syncCalendarForUser(userId: string): Promise<number> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.calendarConnected) return 0;

  let result;
  try {
    result = await listEvents(userId, user.calendarSyncToken);
  } catch (err) {
    if (err instanceof GoogleNotConnectedError) return 0;
    throw err;
  }

  if (result.invalidToken) {
    // token expired: full resync
    result = await listEvents(userId, null);
  }

  let changed = 0;
  for (const ev of result.events) {
    const meeting = await prisma.meeting.findFirst({
      where: { googleEventId: ev.id, organizerId: userId },
    });
    if (!meeting) continue;

    if (ev.status === "cancelled") {
      if (meeting.status !== "CANCELLED") {
        await prisma.meeting.update({ where: { id: meeting.id }, data: { status: "CANCELLED" } });
        await prisma.message.create({
          data: {
            leadId: meeting.leadId,
            authorId: userId,
            type: "SYSTEM",
            body: `<p>Meeting <b>${meeting.title}</b> was cancelled in Google Calendar.</p>`,
          },
        });
        await refreshLeadMeetingOn(meeting.leadId);
        changed++;
      }
      continue;
    }

    // moved?
    if (ev.start && ev.end) {
      const movedStart = Math.abs(ev.start.getTime() - meeting.start.getTime()) > 60_000;
      const movedEnd = Math.abs(ev.end.getTime() - meeting.end.getTime()) > 60_000;
      if (movedStart || movedEnd) {
        await prisma.meeting.update({
          where: { id: meeting.id },
          data: { start: ev.start, end: ev.end, ...(ev.hangoutLink ? { meetLink: ev.hangoutLink } : {}) },
        });
        await prisma.message.create({
          data: {
            leadId: meeting.leadId,
            authorId: userId,
            type: "SYSTEM",
            body: `<p>Meeting <b>${meeting.title}</b> moved to <b>${formatIST(ev.start)}</b> (IST) in Google Calendar.</p>`,
          },
        });
        await refreshLeadMeetingOn(meeting.leadId);
        changed++;
      }
    }
  }

  if (result.nextSyncToken) {
    await prisma.user.update({
      where: { id: userId },
      data: { calendarSyncToken: result.nextSyncToken, lastCalendarSyncAt: new Date() },
    });
  } else {
    await prisma.user.update({ where: { id: userId }, data: { lastCalendarSyncAt: new Date() } });
  }

  return changed;
}
