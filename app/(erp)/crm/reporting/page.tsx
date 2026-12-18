import { getCurrentUser, resolveScope } from "@/lib/rbac";
import { parseSearchParams } from "@/lib/leads/search";
import { getStagesLite, getSalespeople, getSavedFilters } from "@/lib/queries/meta";
import { getReportData } from "@/lib/queries/reporting";
import { ViewShell } from "@/components/crm/ViewShell";
import { Dashboard } from "@/components/crm/reporting/Dashboard";

export const dynamic = "force-dynamic";

export default async function ReportingPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const user = (await getCurrentUser())!;
  const state = parseSearchParams(searchParams);
  const scope = await resolveScope(user);
  const [data, stages, salespeople, savedFilters] = await Promise.all([
    getReportData(scope),
    getStagesLite(),
    getSalespeople(),
    getSavedFilters(user.id),
  ]);

  return (
    <ViewShell
      breadcrumb="Reporting"
      state={state}
      currentView="pivot"
      total={data.byStage.reduce((n, s) => n + s.count, 0)}
      savedFilters={savedFilters}
      stages={stages}
      salespeople={salespeople}
    >
      <Dashboard data={data} />
    </ViewShell>
  );
}
