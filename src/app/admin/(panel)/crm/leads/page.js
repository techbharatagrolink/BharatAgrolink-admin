import { ResourcePage } from "@/components/admin/resource/resource-page";
import { AisensyAutoSync, LeadSheetBar } from "@/components/admin/crm/lead-sheet-bar";
import { LeadProfileLauncher } from "@/components/admin/crm/customer-profile-modal";
import { Suspense } from "react";
import { CrmActivityFeed } from "@/components/admin/crm/crm-activity-feed";
import { CreateOrderButton } from "@/components/admin/orders/create-order-dialog";
import { checkPermission } from "@/lib/auth/session";
import { mySalesTarget } from "@/lib/services/admin/crm-sheet";

export const metadata = { title: "CRM Lead Sheet" };

export default async function CrmLeadsPage({ searchParams }) {
  const params = await searchParams;
  const { user, allowed } = await checkPermission("crm.leads");
  // the target bar streams in on its own: the list no longer waits for it
  const targetPromise = allowed ? mySalesTarget(user).catch(() => null) : Promise.resolve(null);
  // AiSensy sync imports leads: only for roles that may add leads (the API checks the same).
  const { allowed: canSync } = await checkPermission("crm.leads", "add");
  // Create order (same form as Orders > Create Order): in the header, and in a picked lead's panel filled from that lead
  const { allowed: canOrder } = await checkPermission("orders", "add");
  const day = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
  const from = day(params.from);
  const to = day(params.to);
  // right side: the team's live activity (which agent contacted which customer, status, last discussion), on the page's date
  const aside = allowed ? (
    <Suspense>
      <CrmActivityFeed key={`${from}_${to}`} from={from} to={to} canOrder={canOrder} />
    </Suspense>
  ) : null;
  return (
    <ResourcePage resourceKey="crm.leads" pathname="/admin/crm/leads" searchParams={params} aside={aside} actions={canOrder ? <CreateOrderButton /> : null}>
      <AisensyAutoSync canSync={canSync} />
      <Suspense fallback={null}>
        <TargetBar promise={targetPromise} canSync={canSync} />
      </Suspense>
      {/* clicking a lead opens its customer profile in a modal over the sheet (?profile=<id>) */}
      <LeadProfileLauncher />
    </ResourcePage>
  );
}

async function TargetBar({ promise, canSync }) {
  return <LeadSheetBar target={await promise} canSync={canSync} />;
}
