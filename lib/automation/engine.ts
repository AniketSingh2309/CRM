import { prisma } from "@/lib/db";
import type { AutomationTrigger, Lead } from "@prisma/client";
import { scheduleActivity } from "@/lib/services/activity";
import { addDays, startOfDay } from "date-fns";

export type AutomationEvent =
  | { kind: "ON_CREATE"; lead: Lead; actorId: string }
  | { kind: "ON_STAGE_CHANGE"; lead: Lead; actorId: string; fromStageId: string | null; toStageId: string }
  | { kind: "ON_FIELD_CHANGE"; lead: Lead; actorId: string; field: string }
  | { kind: "ON_INACTIVITY_DAYS"; lead: Lead; actorId: string; days: number };

type ActionDef =
  | { kind: "CREATE_ACTIVITY"; activityType: string; summary: string; dueInDays?: number; assignTo?: "SALESPERSON" | "ACTOR" }
  | { kind: "ASSIGN_USER"; userId: string }
  | { kind: "SEND_EMAIL_TEMPLATE"; templateId: string }
  | { kind: "SET_FIELD"; field: string; value: unknown }
  | { kind: "ADD_TAG"; tagId: string };

const TRIGGER_MAP: Record<AutomationEvent["kind"], AutomationTrigger> = {
  ON_CREATE: "ON_CREATE",
  ON_STAGE_CHANGE: "ON_STAGE_CHANGE",
  ON_FIELD_CHANGE: "ON_FIELD_CHANGE",
  ON_INACTIVITY_DAYS: "ON_INACTIVITY_DAYS",
};

/** The single entry point for automations. Called from server actions + cron. */
export async function runAutomations(event: AutomationEvent): Promise<void> {
  const rules = await prisma.automationRule.findMany({
    where: { active: true, trigger: TRIGGER_MAP[event.kind] },
    orderBy: { sequence: "asc" },
  });

  for (const rule of rules) {
    if (!matchesCondition(rule.condition, event)) continue;
    const actions = (rule.actions as unknown as ActionDef[]) || [];
    for (const action of actions) {
      try {
        await applyAction(action, event);
      } catch (err) {
        console.error(`Automation "${rule.name}" action failed`, err);
      }
    }
  }
}

function matchesCondition(condition: unknown, event: AutomationEvent): boolean {
  if (!condition) return true;
  const c = condition as Record<string, unknown>;
  if (event.kind === "ON_STAGE_CHANGE" && c.toStageId) {
    return c.toStageId === event.toStageId;
  }
  if (event.kind === "ON_FIELD_CHANGE" && c.field) {
    return c.field === event.field;
  }
  if (event.kind === "ON_INACTIVITY_DAYS" && typeof c.days === "number") {
    return event.days >= (c.days as number);
  }
  return true;
}

async function applyAction(action: ActionDef, event: AutomationEvent): Promise<void> {
  const lead = event.lead;
  switch (action.kind) {
    case "CREATE_ACTIVITY": {
      const assignedToId =
        action.assignTo === "ACTOR"
          ? event.actorId
          : lead.salespersonId || event.actorId;
      // avoid duplicate open activity with same summary
      const existing = await prisma.activity.findFirst({
        where: { leadId: lead.id, summary: action.summary, doneAt: null },
      });
      if (existing) break;
      const due = startOfDay(addDays(new Date(), action.dueInDays ?? 0));
      await scheduleActivity({
        leadId: lead.id,
        type: (action.activityType as never) || "TODO",
        summary: action.summary,
        dueDate: due,
        assignedToId,
        withCalendarReminder: true,
      });
      break;
    }
    case "ASSIGN_USER": {
      await prisma.lead.update({ where: { id: lead.id }, data: { salespersonId: action.userId } });
      break;
    }
    case "SET_FIELD": {
      await prisma.lead.update({
        where: { id: lead.id },
        data: { [action.field]: action.value } as never,
      });
      break;
    }
    case "ADD_TAG": {
      await prisma.lead.update({
        where: { id: lead.id },
        data: { tags: { connect: { id: action.tagId } } },
      });
      break;
    }
    case "SEND_EMAIL_TEMPLATE": {
      // Logged as a system note; actual send requires the salesperson's Gmail.
      await prisma.message.create({
        data: {
          leadId: lead.id,
          authorId: null,
          type: "SYSTEM",
          body: `<p>Automation queued email template.</p>`,
        },
      });
      break;
    }
  }
}
