import { prisma } from "@/lib/db";
import { getStagesLite } from "@/lib/queries/meta";
import { AutomationClient } from "@/components/settings/AutomationClient";

export const dynamic = "force-dynamic";

export default async function AutomationPage() {
  const [rules, stages] = await Promise.all([
    prisma.automationRule.findMany({ orderBy: { sequence: "asc" } }),
    getStagesLite(),
  ]);
  return <AutomationClient rules={rules.map((r) => ({ ...r }))} stages={stages} />;
}
