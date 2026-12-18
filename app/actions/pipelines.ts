"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser, canManageSettings } from "@/lib/rbac";
import { run, type ActionResult } from "@/lib/actionResult";
import type { SessionUser } from "@/lib/rbac";

const nameSchema = z.string().trim().min(1, "Pipeline name is required").max(60, "Name is too long");

/** Owner of the pipeline, or an admin/CEO, may edit it. */
function mayEdit(pipeline: { ownerId: string | null }, user: SessionUser): boolean {
  return pipeline.ownerId === user.id || canManageSettings(user.role);
}

/** Starter stages every new pipeline gets so it's usable immediately. */
const STARTER_STAGES = [
  { name: "New", isWon: false },
  { name: "Qualified", isWon: false },
  { name: "Proposition", isWon: false },
  { name: "Won", isWon: true },
  { name: "Lost", isWon: false },
];

/** Create a private pipeline owned by the current user, pre-seeded with stages. */
export async function createPipeline(name: string): Promise<ActionResult<{ id: string }>> {
  return run(async () => {
    const me = await requireUser();
    const clean = nameSchema.parse(name);

    const max = await prisma.pipeline.aggregate({ where: { ownerId: me.id }, _max: { sequence: true } });
    const pipeline = await prisma.pipeline.create({
      data: {
        name: clean,
        ownerId: me.id,
        isDefault: false,
        sequence: (max._max.sequence ?? 0) + 1,
        stages: {
          create: STARTER_STAGES.map((s, i) => ({ name: s.name, isWon: s.isWon, sequence: i + 1 })),
        },
      },
      select: { id: true },
    });

    revalidatePath("/crm/pipeline");
    return { ok: true, data: { id: pipeline.id } };
  });
}

/** Rename a pipeline (owner or admin). The shared default can be renamed by admins. */
export async function renamePipeline(id: string, name: string): Promise<ActionResult> {
  return run(async () => {
    const me = await requireUser();
    const clean = nameSchema.parse(name);
    const pipeline = await prisma.pipeline.findUnique({ where: { id }, select: { ownerId: true } });
    if (!pipeline) return { ok: false, error: "Pipeline not found." };
    if (!mayEdit(pipeline, me)) return { ok: false, error: "You can't edit this pipeline." };
    await prisma.pipeline.update({ where: { id }, data: { name: clean } });
    revalidatePath("/crm/pipeline");
    return { ok: true };
  });
}

/** Delete a pipeline and its (empty) stages. Blocked if it holds any leads. */
export async function deletePipeline(id: string): Promise<ActionResult> {
  return run(async () => {
    const me = await requireUser();
    const pipeline = await prisma.pipeline.findUnique({ where: { id }, select: { ownerId: true, isDefault: true } });
    if (!pipeline) return { ok: false, error: "Pipeline not found." };
    if (pipeline.isDefault) return { ok: false, error: "The default pipeline can't be deleted." };
    if (!mayEdit(pipeline, me)) return { ok: false, error: "You can't delete this pipeline." };

    const leadCount = await prisma.lead.count({ where: { stage: { pipelineId: id } } });
    if (leadCount > 0) {
      return {
        ok: false,
        error: `This pipeline still has ${leadCount} lead(s). Move or delete them first.`,
      };
    }
    // stages cascade-delete with the pipeline (onDelete: Cascade)
    await prisma.pipeline.delete({ where: { id } });
    revalidatePath("/crm/pipeline");
    return { ok: true };
  });
}
