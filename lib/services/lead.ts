import { prisma } from "@/lib/db";
import { diffTrackedFields, postTracking } from "@/lib/tracking/track";
import { runAutomations } from "@/lib/automation/engine";
import type { Lead } from "@prisma/client";

const TRACKED = ["stageId", "salespersonId", "priority", "expectedRevenue", "calledOn", "meetingOn"];

/**
 * Update a lead's scalar fields, writing tracking messages for tracked fields
 * and firing the relevant automations.
 */
export async function updateLead(
  leadId: string,
  actorId: string,
  data: Record<string, unknown>
): Promise<Lead> {
  const before = await prisma.lead.findUniqueOrThrow({ where: { id: leadId } });

  // Won / Lost bookkeeping when stage changes to a won/lost stage.
  if (data.stageId && data.stageId !== before.stageId) {
    const stage = await prisma.stage.findUnique({ where: { id: data.stageId as string } });
    if (stage?.isWon) {
      data.wonAt = new Date();
      data.probability = 100;
      data.active = true;
    }
  }

  const after = await prisma.lead.update({
    where: { id: leadId },
    data: data as never,
  });

  // tracking
  const changes = await diffTrackedFields(
    before as unknown as Record<string, unknown>,
    after as unknown as Record<string, unknown>
  );
  if (changes.length) await postTracking(leadId, actorId, changes);

  // automations
  if (data.stageId && data.stageId !== before.stageId) {
    await runAutomations({
      kind: "ON_STAGE_CHANGE",
      lead: after,
      actorId,
      fromStageId: before.stageId,
      toStageId: after.stageId,
    });
  }
  for (const f of TRACKED) {
    if (f === "stageId") continue;
    if (f in data && (data as never)[f] !== (before as never)[f]) {
      await runAutomations({ kind: "ON_FIELD_CHANGE", lead: after, actorId, field: f });
    }
  }

  return after;
}

export async function markLost(leadId: string, actorId: string, reason: string): Promise<Lead> {
  const lead = await prisma.lead.update({
    where: { id: leadId },
    data: { active: false, lostAt: new Date(), lostReason: reason, probability: 0 },
  });
  // move to a "Lost" stage if one exists
  const lostStage = await prisma.stage.findFirst({ where: { name: "Lost" } });
  if (lostStage && lead.stageId !== lostStage.id) {
    await prisma.lead.update({ where: { id: leadId }, data: { stageId: lostStage.id } });
  }
  await prisma.message.create({
    data: {
      leadId,
      authorId: actorId,
      type: "SYSTEM",
      body: `<p>Marked <b>Lost</b> — ${reason}</p>`,
    },
  });
  return lead;
}

export async function markWon(leadId: string, actorId: string): Promise<Lead> {
  const wonStage = await prisma.stage.findFirst({ where: { isWon: true }, orderBy: { sequence: "asc" } });
  const lead = await updateLead(leadId, actorId, {
    ...(wonStage ? { stageId: wonStage.id } : {}),
    wonAt: new Date(),
    probability: 100,
    active: true,
  });
  await prisma.message.create({
    data: { leadId, authorId: actorId, type: "SYSTEM", body: `<p>🎉 Marked <b>Won</b></p>` },
  });
  return lead;
}
