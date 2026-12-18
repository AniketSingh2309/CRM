import { redirect } from "next/navigation";
import { getCurrentUser, hasExecPortal } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function CrmIndex() {
  // CEO/COO don't run a personal pipeline — send them to their activity portal.
  const user = await getCurrentUser();
  if (user && hasExecPortal(user.role)) redirect("/crm/team");
  redirect("/crm/pipeline");
}
