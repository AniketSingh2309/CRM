import { prisma } from "@/lib/db";
import { backoffMs } from "@/lib/syncQueue";
import { syncMeetingToGoogle } from "@/lib/services/meeting";
import { deleteEvent } from "@/lib/google/calendar";

/** Process queued Google jobs with exponential backoff. */
export async function processSyncQueue(limit = 25): Promise<{ done: number; failed: number }> {
  const jobs = await prisma.syncQueue.findMany({
    where: { status: "PENDING", nextRunAt: { lte: new Date() } },
    orderBy: { nextRunAt: "asc" },
    take: limit,
  });

  let done = 0;
  let failed = 0;

  for (const job of jobs) {
    await prisma.syncQueue.update({ where: { id: job.id }, data: { status: "RUNNING" } });
    try {
      const payload = job.payload as Record<string, unknown>;
      switch (job.type) {
        case "CALENDAR_INSERT": {
          if (payload.meetingId) {
            const res = await syncMeetingToGoogle(payload.meetingId as string);
            if (!res.ok) throw new Error("insert not ok");
          }
          break;
        }
        case "CALENDAR_PATCH": {
          if (payload.meetingId) {
            const res = await syncMeetingToGoogle(payload.meetingId as string);
            if (!res.ok) throw new Error("patch not ok");
          }
          break;
        }
        case "CALENDAR_DELETE": {
          if (job.userId && payload.eventId) {
            await deleteEvent(job.userId, (payload.calendarId as string) || "primary", payload.eventId as string);
          }
          break;
        }
        default:
          break;
      }
      await prisma.syncQueue.update({ where: { id: job.id }, data: { status: "DONE" } });
      done++;
    } catch (err) {
      const attempts = job.attempts + 1;
      const giveUp = attempts >= job.maxAttempts;
      await prisma.syncQueue.update({
        where: { id: job.id },
        data: {
          status: giveUp ? "FAILED" : "PENDING",
          attempts,
          nextRunAt: new Date(Date.now() + backoffMs(attempts)),
          lastError: err instanceof Error ? err.message : String(err),
        },
      });
      failed++;
    }
  }

  return { done, failed };
}
