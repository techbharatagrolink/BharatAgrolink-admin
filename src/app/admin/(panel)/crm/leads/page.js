import { ResourcePage } from "@/components/admin/resource/resource-page";
import { AisensyAutoSync } from "@/components/admin/crm/lead-sheet-bar";
import { SalesTargetPanel } from "@/components/admin/crm/sales-target/sales-target-panel";
import { LeadProfileLauncher } from "@/components/admin/crm/customer-profile-modal";
import { Suspense } from "react";
import { CrmActivityFeed } from "@/components/admin/crm/crm-activity-feed";
import { CreateOrderButton } from "@/components/admin/orders/create-order-dialog";
import { checkPermission } from "@/lib/auth/session";
import { salesTargetSummary } from "@/lib/services/admin/sales-targets";
import { targetFiltersOf } from "@/components/admin/crm/sales-target/target-filters";

export const metadata = { title: "CRM Lead Sheet" };

export default async function CrmLeadsPage({ searchParams }) {
  const params = await searchParams;
  const { user, allowed } = await checkPermission("crm.leads");
  // the sales panel follows the sheet's filters: date range (Order activity section) and "Assigned to" (managers).
  // It is not remounted when they change: it keeps its figures on screen, shows "Updating…" and takes the new ones.
  const targetFilters = targetFiltersOf((k) => params[k]);
  // sales target cards stream in on their own: the list never waits for them. A failed load is shown as an
  // error in the panel, never as zero figures.
  const targetPromise = allowed
    ? salesTargetSummary(user, targetFilters).then(
        (data) => ({ ok: true, data }),
        (error) => ({ ok: false, status: error?.status, message: error?.status === 404 && !error?.code ? "The API does not have sales targets yet. Restart the backend after running its migration." : error?.message || "Could not load the sales targets." }),
      )
    : Promise.resolve(null);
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
        <TargetBar promise={targetPromise} canSync={canSync} filters={targetFilters} />
      </Suspense>
      {/* clicking a lead opens its customer profile in a modal over the sheet (?profile=<id>) */}
      <LeadProfileLauncher />
    </ResourcePage>
  );
}

async function TargetBar({ promise, canSync, filters }) {
  return <SalesTargetPanel initial={await promise} canSync={canSync} filters={filters} />;
}
