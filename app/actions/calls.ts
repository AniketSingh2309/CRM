"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/rbac";
import { run, type ActionResult } from "@/lib/actionResult";
import { logCall } from "@/lib/services/call";

const schema = z.object({
  leadId: z.string(),
  calledAt: z.coerce.date(),
  durationMin: z.coerce.number().min(0).default(0),
  outcome: z.enum(["CONNECTED", "NO_ANSWER", "BUSY", "CALLBACK", "WRONG_NUMBER"]),
  summary: z.string().optional(),
  followUpAt: z.coerce.date().optional().nullable(),
});

export async function logCallAction(input: unknown): Promise<ActionResult> {
  return run(async () => {
    const user = await requireUser();
    const data = schema.parse(input);
    const { googleOk } = await logCall({
      leadId: data.leadId,
      calledById: user.id,
      calledAt: data.calledAt,
      durationMin: data.durationMin,
      outcome: data.outcome,
      summary: data.summary,
      followUpAt: data.followUpAt ?? null,
    });
    revalidatePath(`/crm/leads/${data.leadId}`);
    revalidatePath("/crm/pipeline");
    if (data.followUpAt && !googleOk) {
      return { ok: true, warning: "Call saved, but the follow-up could not be added to Google Calendar. It will retry." };
    }
    return { ok: true };
  });
}
