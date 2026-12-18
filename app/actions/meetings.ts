"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/rbac";
import { run, type ActionResult } from "@/lib/actionResult";
import { createMeeting, updateMeeting, cancelMeeting } from "@/lib/services/meeting";

const schema = z.object({
  leadId: z.string(),
  title: z.string().min(1),
  description: z.string().optional(),
  start: z.coerce.date(),
  durationMin: z.coerce.number().min(5).default(45),
  attendees: z.array(z.string()).default([]),
  location: z.string().optional(),
  addMeet: z.boolean().default(true),
});

export async function scheduleMeetingAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return run(async () => {
    const user = await requireUser();
    const data = schema.parse(input);
    const end = new Date(data.start.getTime() + data.durationMin * 60_000);
    const { meetingId, google } = await createMeeting({
      leadId: data.leadId,
      organizerId: user.id,
      title: data.title,
      description: data.description,
      start: data.start,
      end,
      attendees: data.attendees.filter(Boolean),
      location: data.location,
      addMeet: data.addMeet,
    });
    revalidatePath(`/crm/leads/${data.leadId}`);
    revalidatePath("/crm/calendar");
    revalidatePath("/crm/pipeline");
    if (!google.ok) {
      return {
        ok: true,
        data: { id: meetingId },
        warning: google.needsReconnect
          ? "Meeting saved. Connect Google Calendar in Settings to create the event + Meet link."
          : "Meeting saved, but the Google Calendar event failed. It will retry automatically.",
      };
    }
    return { ok: true, data: { id: meetingId } };
  });
}

/** Editing lead.meetingOn directly creates a meeting. */
export async function setMeetingOn(leadId: string, start: Date): Promise<ActionResult> {
  return run(async () => {
    const user = await requireUser();
    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: leadId } });
    const end = new Date(start.getTime() + 45 * 60_000);
    const attendees = [lead.email, user.email].filter(Boolean) as string[];
    const { google } = await createMeeting({
      leadId,
      organizerId: user.id,
      title: `Meeting – ${lead.institutionName}`,
      start,
      end,
      attendees,
      addMeet: true,
    });
    revalidatePath(`/crm/leads/${leadId}`);
    revalidatePath("/crm/calendar");
    if (!google.ok) return { ok: true, warning: "Saved. Google event will retry." };
    return { ok: true };
  });
}

export async function updateMeetingAction(
  meetingId: string,
  input: { title?: string; description?: string; start?: Date; durationMin?: number; attendees?: string[]; location?: string }
): Promise<ActionResult> {
  return run(async () => {
    await requireUser();
    const patch: Record<string, unknown> = { ...input };
    if (input.start && input.durationMin) {
      patch.end = new Date(input.start.getTime() + input.durationMin * 60_000);
    }
    const res = await updateMeeting(meetingId, patch as never);
    const m = await prisma.meeting.findUnique({ where: { id: meetingId } });
    if (m) revalidatePath(`/crm/leads/${m.leadId}`);
    revalidatePath("/crm/calendar");
    if (!res.ok) return { ok: true, warning: "Saved locally; Google update will retry." };
    return { ok: true };
  });
}

export async function cancelMeetingAction(meetingId: string): Promise<ActionResult> {
  return run(async () => {
    await requireUser();
    const m = await prisma.meeting.findUnique({ where: { id: meetingId } });
    await cancelMeeting(meetingId);
    if (m) revalidatePath(`/crm/leads/${m.leadId}`);
    revalidatePath("/crm/calendar");
    return { ok: true };
  });
}
