"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/rbac";
import { run, type ActionResult } from "@/lib/actionResult";
import { scheduleActivity, markActivityDone } from "@/lib/services/activity";

const scheduleSchema = z.object({
  leadId: z.string(),
  type: z.enum(["CALL", "EMAIL", "MEETING", "TODO", "FOLLOW_UP"]),
  summary: z.string().min(1, "Summary is required"),
  note: z.string().optional(),
  dueDate: z.coerce.date(),
  assignedToId: z.string().optional(),
});

export async function scheduleActivityAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return run(async () => {
    const user = await requireUser();
    const data = scheduleSchema.parse(input);
    const activity = await scheduleActivity({
      leadId: data.leadId,
      type: data.type,
      summary: data.summary,
      note: data.note,
      dueDate: data.dueDate,
      assignedToId: data.assignedToId || user.id,
      withCalendarReminder: true,
    });
    revalidatePath(`/crm/leads/${data.leadId}`);
    revalidatePath("/crm/activities");
    return { ok: true, data: { id: activity.id } };
  });
}

export async function getOpenActivities(
  leadId: string
): Promise<{ id: string; type: string; summary: string; dueDate: string; assignedTo: string | null }[]> {
  await requireUser();
  const { prisma } = await import("@/lib/db");
  const rows = await prisma.activity.findMany({
    where: { leadId, doneAt: null },
    include: { assignedTo: { select: { name: true, email: true } } },
    orderBy: { dueDate: "asc" },
  });
  return rows.map((a) => ({
    id: a.id,
    type: a.type,
    summary: a.summary,
    dueDate: a.dueDate.toISOString(),
    assignedTo: a.assignedTo ? a.assignedTo.name || a.assignedTo.email : null,
  }));
}

export async function markDone(activityId: string, feedback?: string): Promise<ActionResult> {
  return run(async () => {
    await requireUser();
    const activity = await markActivityDone(activityId, feedback);
    revalidatePath(`/crm/leads/${activity.leadId}`);
    revalidatePath("/crm/activities");
    revalidatePath("/crm/pipeline");
    return { ok: true };
  });
}

export async function cancelActivity(activityId: string): Promise<ActionResult> {
  return run(async () => {
    await requireUser();
    const { prisma } = await import("@/lib/db");
    const act = await prisma.activity.delete({ where: { id: activityId } });
    revalidatePath(`/crm/leads/${act.leadId}`);
    revalidatePath("/crm/activities");
    return { ok: true };
  });
}
