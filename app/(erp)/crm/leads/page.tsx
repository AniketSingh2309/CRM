import { redirect } from "next/navigation";
import { getCurrentUser, leadScopeWhere, hasExecPortal } from "@/lib/rbac";
import { parseSearchParams } from "@/lib/leads/search";
import { getLeadRows } from "@/lib/leads/data";
import { getStagesLite, getSalespeople, getSavedFilters, getTagsLite } from "@/lib/queries/meta";
import { ViewShell } from "@/components/crm/ViewShell";
import { ListView } from "@/components/crm/list/ListView";

export const dynamic = "force-dynamic";

export default async function LeadsListPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const user = (await getCurrentUser())!;
  if (hasExecPortal(user.role)) redirect("/crm/team");
  const state = parseSearchParams(searchParams);
  const scopeWhere = await leadScopeWhere(user);

  const [rows, stages, salespeople, savedFilters, tags] = await Promise.all([
    getLeadRows(state, user.id, scopeWhere),
    getStagesLite(),
    getSalespeople(),
    getSavedFilters(user.id),
    getTagsLite(),
  ]);

  return (
    <ViewShell
      breadcrumb="Leads"
      state={state}
      currentView="list"
      total={rows.length}
      savedFilters={savedFilters}
      stages={stages}
      salespeople={salespeople}
    >
      <ListView rows={rows} groupBy={state.groupBy} meta={{ stages, salespeople, tags }} />
    </ViewShell>
  );
}
