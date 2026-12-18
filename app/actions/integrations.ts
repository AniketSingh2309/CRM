"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/rbac";
import { run, type ActionResult } from "@/lib/actionResult";
import { syncGmailForUser } from "@/lib/sync/gmail";
import { syncCalendarForUser } from "@/lib/sync/calendar";

export async function disconnectGoogle(): Promise<ActionResult> {
  return run(async () => {
    const user = await requireUser();
    await prisma.user.update({
      where: { id: user.id },
      data: {
        googleRefreshTokenEnc: null,
        gmailConnected: false,
        calendarConnected: false,
        gmailHistoryId: null,
        calendarSyncToken: null,
        needsReconnect: true,
      },
    });
    revalidatePath("/settings/integrations");
    return { ok: true };
  });
}

export async function syncGmailNow(): Promise<ActionResult<{ count: number }>> {
  return run(async () => {
    const user = await requireUser();
    const count = await syncGmailForUser(user.id);
    revalidatePath("/settings/integrations");
    return { ok: true, data: { count } };
  });
}

export async function syncCalendarNow(): Promise<ActionResult<{ count: number }>> {
  return run(async () => {
    const user = await requireUser();
    const count = await syncCalendarForUser(user.id);
    revalidatePath("/settings/integrations");
    revalidatePath("/crm/calendar");
    return { ok: true, data: { count } };
  });
}
