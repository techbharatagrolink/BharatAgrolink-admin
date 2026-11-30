import Link from "next/link";
import { Headset, Hourglass, Megaphone, Presentation, RotateCcw, Route, TrendingDown, Truck, Undo2 } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { getOperationsLiveDashboard } from "@/lib/services/admin/insights";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { OpsSummaryCard } from "@/components/admin/operations/ops-summary-card";
import { OpsLiveRefresh } from "@/components/admin/operations/ops-live-refresh";

export const metadata = { title: "Operations Live Dashboard" };
export const dynamic = "force-dynamic";

const TITLE = "Operations Live Dashboard";

/** "Needs action" while there is work in the queue, "All clear" when it is empty. */
const queueBadge = (count, tone = "warning") => (count > 0 ? { label: "Needs action", tone } : { label: "All clear", tone: "success" });

const ordersHref = (status) => `/admin/orders?status=${encodeURIComponent(status)}`;

/**
 * Shipment cards: the main number is today's orders (status changed to it today, IST); these rows split the
 * rest by how long they have sat in the status, then the total currently in it. Only rows an existing
 * orders-list filter can show exactly are links (`allHref` for the total); the ageing rows are counts only.
 */
function ageingRows(d, stage, total, allHref) {
  const a = d?.ageing?.[stage] ?? {};
  return [
    { label: "1–7 days", value: d ? a["1-7"] : null },
    { label: "Over 7 days (stuck)", value: d ? a["8+"] : null, tone: "danger" },
    { label: "All in this status", value: d ? total : null, href: allHref },
  ];
}

const todayValue = (d, stage) => (d?.ageing?.[stage] ? d.ageing[stage].today : null);

/** Couriers shown by name on the Stuck card; the rest are summed into "Other couriers". */
const TOP_COURIERS = 8;

function Section({ title, description, children }) {

  return (
    <section className="mt-6 first:mt-0">
      <div className="mb-3">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {description && <p className="text-small text-ink-muted">{description}</p>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{children}</div>
    </section>
  );
}

export default async function OperationsLiveDashboardPage() {
  const { user, allowed } = await checkPermission("operations.dashboard");
  if (!allowed) {
    return (
      <>
        <PageHeader title={TITLE} />
        <PermissionDenied module="the operations live dashboard" />
      </>
    );
  }

  const d = await getOperationsLiveDashboard(user);
  const support = d?.support ?? {};
  const correction = d?.correction ?? {};
  const returns = d?.returns ?? {};
  const orders = d?.orders ?? {};
  const products = d?.products ?? {};
  const returnsTotal = d ? (returns.pendingReturns ?? 0) + (returns.pendingRefunds ?? 0) : null;
  const stuck = d?.stuck ?? { total: 0, byCourier: [] };
  const couriers = stuck.byCourier ?? [];
  const otherCouriers = couriers.slice(TOP_COURIERS).reduce((sum, c) => sum + c.orders, 0);
  const stuckRows = [
    ...couriers.slice(0, TOP_COURIERS).map((c) => ({ label: c.courier, value: c.orders, tone: "danger" })),
    ...(otherCouriers > 0 ? [{ label: `Other couriers (${couriers.length - TOP_COURIERS})`, value: otherCouriers }] : []),
  ];

  return (
    <>
      <PageHeader
        title={TITLE}
        description="What needs the operations team right now. Counts are live; click a card to open the matching records."
        actions={<OpsLiveRefresh generatedAt={d?.generatedAt} />}
        meta={
          <Link href="/admin/operations" className="text-small font-medium text-brand-700 hover:underline">
            Operations Center →
          </Link>
        }
      />

      {!d && (
        <Notice tone="danger" className="mb-4">
          Could not load the live counts. Check your connection and press Refresh.
        </Notice>
      )}

      <Section title="Action queue" description="Tickets, pricing corrections and returns waiting on the team.">
        <OpsSummaryCard
          title="Help & Support"
          icon={Headset}
          tone="info"
          value={d ? support.openToday : null}
          caption="Open tickets raised today"
          href="/admin/support"
          badge={d ? queueBadge(support.openToday, support.urgentToday > 0 ? "danger" : "warning") : null}
          details={[
            { label: "Urgent (today)", value: d ? support.urgentToday : null },
            { label: "All open tickets", value: d ? support.openAll : null, href: "/admin/support" },
          ]}
        />
        <OpsSummaryCard
          title="Product Contribution Correction"
          icon={TrendingDown}
          tone="danger"
          value={d ? correction.lossMaking : null}
          caption="High priority: loss-making products"
          href="/admin/pricing/profitability-audit"
          badge={d ? queueBadge(correction.lossMaking, "danger") : null}
          details={[
            { label: "Below margin floor", value: d ? correction.belowFloor : null, href: "/admin/pricing/profitability-audit" },
            { label: "Price proposals with vendor", value: d ? correction.proposalsOpen : null, href: "/admin/pricing/proposals?tab=open" },
          ]}
        />
        <OpsSummaryCard
          title="Return & Refund"
          icon={Undo2}
          tone="warning"
          value={returnsTotal}
          caption="Pending returns and refunds"
          href="/admin/returns?status=Pending"
          badge={d ? queueBadge(returnsTotal) : null}
          details={[
            { label: "Returns awaiting decision", value: d ? returns.pendingReturns : null, href: "/admin/returns?status=Pending" },
            { label: "Refunds not yet processed", value: d ? returns.pendingRefunds : null, href: "/admin/refunds?status=Pending" },
          ]}
        />
      </Section>

      <Section title="Shipments" description="Today's orders in each status; the rows below show how long the rest have sat in it.">
        <OpsSummaryCard
          title="Out for Delivery"
          icon={Truck}
          tone="info"
          value={todayValue(d, "ofd")}
          caption="Orders that went out for delivery today"
          href={ordersHref("Out for Delivery")}
          badge={d ? { label: "Today", tone: "info" } : null}
          details={ageingRows(d, "ofd", orders.outForDelivery, ordersHref("Out for Delivery"))}
        />
        <OpsSummaryCard
          title="In Transit"
          icon={Route}
          tone="brand"
          value={todayValue(d, "transit")}
          caption="Orders that went in transit today"
          href={ordersHref("In Transit")}
          badge={d ? { label: "Today", tone: "info" } : null}
          details={ageingRows(d, "transit", orders.inTransit, ordersHref("In Transit"))}
        />
        <OpsSummaryCard
          title="RTO Orders"
          icon={RotateCcw}
          tone="danger"
          value={todayValue(d, "rto")}
          caption="Orders marked RTO today (not yet back with the seller)"
          href={ordersHref("RTO")}
          badge={d ? queueBadge(todayValue(d, "rto"), "danger") : null}
          details={[...ageingRows(d, "rto", orders.rtoActive), { label: "RTO delivered (all time)", value: d ? orders.rtoDelivered : null, href: ordersHref("RTO Delivered") }]}
        />
        <OpsSummaryCard
          className="sm:col-span-2 xl:col-span-3"
          title="Stuck Shipments"
          icon={Hourglass}
          tone="danger"
          value={d ? stuck.total : null}
          caption="Orders out for delivery, in transit or in RTO with no status change for over 7 days: follow up with the courier"
          badge={d ? queueBadge(stuck.total, "danger") : null}
          details={stuckRows}
          detailsColumns={3}
        />
      </Section>

      <Section title="Seller service products" description="Live products whose seller has taken these services.">
        <OpsSummaryCard
          title="Sales Pitch Products"
          icon={Presentation}
          tone="success"
          value={d ? products.salesPitch : null}
          caption="Products available for sales pitching"
          href="/admin/products/with-services?service=sales"
          badge={d ? { label: "Sales pitch service", tone: "success" } : null}
        />
        <OpsSummaryCard
          title="Marketing Products"
          icon={Megaphone}
          tone="brand"
          value={d ? products.marketing : null}
          caption="Products assigned for marketing activities"
          href="/admin/marketing/products-with-services"
          badge={d ? { label: "Marketing services", tone: "brand" } : null}
        />
      </Section>
    </>
  );
}
