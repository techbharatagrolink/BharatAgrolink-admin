import { ResourcePage } from "@/components/admin/resource/resource-page";
import { LeadSheetBar } from "@/components/admin/crm/lead-sheet-bar";
import { LeadProfileLauncher } from "@/components/admin/crm/customer-profile-modal";
import { checkPermission } from "@/lib/auth/session";
import { mySalesTarget } from "@/lib/services/admin/crm-sheet";

export const metadata = { title: "CRM Lead Sheet" };

export default async function CrmLeadsPage({ searchParams }) {
  const params = await searchParams;
  const { user, allowed } = await checkPermission("crm.leads");
  const target = allowed ? await mySalesTarget(user).catch(() => null) : null;
  // AiSensy sync imports leads: only for roles that may add leads (the API checks the same).
  const { allowed: canSync } = await checkPermission("crm.leads", "add");
  return (
    <ResourcePage resourceKey="crm.leads" pathname="/admin/crm/leads" searchParams={params}>
      <LeadSheetBar target={target} canSync={canSync} />
      {/* clicking a lead opens its customer profile in a modal over the sheet (?profile=<id>) */}
      <LeadProfileLauncher />
    </ResourcePage>
  );
}
