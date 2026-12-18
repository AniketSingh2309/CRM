import { prisma } from "@/lib/db";
import { StagesClient } from "@/components/settings/StagesClient";

export const dynamic = "force-dynamic";

export default async function StagesPage() {
  const stages = await prisma.stage.findMany({ orderBy: { sequence: "asc" } });
  return <StagesClient stages={stages.map((s) => ({ ...s }))} />;
}
