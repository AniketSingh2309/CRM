import { prisma } from "@/lib/db";
import { resolveScope, type SessionUser } from "@/lib/rbac";
import { canManageSettings } from "@/lib/roles";

export type PipelineLite = {
  id: string;
  name: string;
  isDefault: boolean;
  ownerId: string | null;
  ownerName: string | null; // null for the shared pipeline
  isMine: boolean;
  canEdit: boolean; // may add/rename/delete its stages & the pipeline itself
};

/**
 * Every pipeline the user may open:
 *   - the shared default (everyone)
 *   - their own pipelines
 *   - pipelines owned by users within their visibility scope (CEO: all;
 *     COO/Manager/Team Lead: their team; TEAM: only their own).
 */
export async function getAccessiblePipelines(user: SessionUser): Promise<PipelineLite[]> {
  const scope = await resolveScope(user);
  const where = scope.all ? {} : { OR: [{ ownerId: null }, { ownerId: { in: scope.userIds } }] };

  const rows = await prisma.pipeline.findMany({
    where,
    orderBy: [{ isDefault: "desc" }, { ownerId: "asc" }, { sequence: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      name: true,
      isDefault: true,
      ownerId: true,
      owner: { select: { name: true, email: true } },
    },
  });

  const admin = canManageSettings(user.role);
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    isDefault: p.isDefault,
    ownerId: p.ownerId,
    ownerName: p.ownerId ? p.owner?.name || p.owner?.email || null : null,
    isMine: p.ownerId === user.id,
    canEdit: p.ownerId === user.id || admin,
  }));
}

/** The id of the shared default pipeline (creating it if somehow missing). */
export async function getDefaultPipelineId(): Promise<string> {
  const p = await prisma.pipeline.findFirst({ where: { isDefault: true }, select: { id: true } });
  if (p) return p.id;
  const created = await prisma.pipeline.create({
    data: { name: "Sales Pipeline", isDefault: true, sequence: 0 },
    select: { id: true },
  });
  return created.id;
}

/** Stages of the default pipeline (for the Leads list / import / settings). */
export async function getDefaultPipelineStages() {
  const id = await getDefaultPipelineId();
  const stages = await prisma.stage.findMany({
    where: { pipelineId: id },
    orderBy: { sequence: "asc" },
    select: { id: true, name: true },
  });
  return { pipelineId: id, stages };
}
