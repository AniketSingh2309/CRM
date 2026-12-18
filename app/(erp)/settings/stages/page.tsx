import { prisma } from "@/lib/db";
import { getDefaultPipelineId } from "@/lib/queries/pipelines";
import { StagesClient } from "@/components/settings/StagesClient";

export const dynamic = "force-dynamic";

export default async function StagesPage() {
  const pipelineId = await getDefaultPipelineId();
  const stages = await prisma.stage.findMany({ where: { pipelineId }, orderBy: { sequence: "asc" } });
  return <StagesClient stages={stages.map((s) => ({ ...s }))} pipelineId={pipelineId} />;
}
