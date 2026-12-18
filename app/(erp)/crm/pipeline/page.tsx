import { redirect } from "next/navigation";
import { getCurrentUser, leadScopeWhere, canManageSettings, hasExecPortal } from "@/lib/rbac";
import { parseSearchParams } from "@/lib/leads/search";
import { getPipeline } from "@/lib/leads/data";
import { getStagesLite, getSalespeople, getSavedFilters } from "@/lib/queries/meta";
import { ViewShell } from "@/components/crm/ViewShell";
import { KanbanBoard } from "@/components/crm/kanban/KanbanBoard";

export const dynamic = "force-dynamic";

export default async function PipelinePage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const user = (await getCurrentUser())!;
  if (hasExecPortal(user.role)) redirect("/crm/team");
  const state = parseSearchParams(searchParams);
  const scopeWhere = await leadScopeWhere(user);

  const [columns, stages, salespeople, savedFilters] = await Promise.all([
    getPipeline(state, user.id, scopeWhere),
    getStagesLite(),
    getSalespeople(),
    getSavedFilters(user.id),
  ]);

  const total = columns.reduce((n, c) => n + c.count, 0);

  return (
    <ViewShell
      breadcrumb="Pipeline"
      state={state}
      currentView="kanban"
      total={total}
      savedFilters={savedFilters}
      stages={stages}
      salespeople={salespeople}
    >
      <KanbanBoard columns={columns} salespeople={salespeople} isAdmin={canManageSettings(user.role)} />
    </ViewShell>
  );
}
