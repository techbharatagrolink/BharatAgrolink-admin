import { Headset, Hourglass, Megaphone, Presentation, RotateCcw, Route, TrendingDown, Truck, Undo2 } from "lucide-react";
import { getOperationsLiveDashboard } from "@/lib/services/admin/insights";
import { Notice } from "@/components/ui/page";
import { OpsSummaryCard } from "@/components/admin/operations/ops-summary-card";
import { OpsLiveRefresh } from "@/components/admin/operations/ops-live-refresh";
import { OrdersSummaryPanel } from "./orders-summary-panel";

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
    { label: "1–7d", value: d ? a["1-7"] : null },
    { label: "Over 7d", value: d ? a["8+"] : null, tone: "danger" },
    { label: "All", value: d ? total : null, href: allHref },
  ];
}

const todayValue = (d, stage) => (d?.ageing?.[stage] ? d.ageing[stage].today : null);

/** Couriers shown by name on the Stuck card; the rest are summed into "Other couriers". */
const TOP_COURIERS = 8;

/** All cards in one grid: 1 column on phones, up to 5 on wide screens (2 rows, Stuck spans 2). */
const GRID = "grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5";

/**
 * Live summary cards shown above the Manage Orders table (action queue, shipments, seller service products).
 * Counts come from GET /admin/orders/summary-cards (Manage Orders view permission). The panel can be collapsed.
 */
export async function OrdersSummaryCards({ user }) {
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
    ...(otherCouriers > 0 ? [{ label: `Others (${couriers.length - TOP_COURIERS})`, value: otherCouriers }] : []),
  ];

  return (
    <OrdersSummaryPanel refresh={<OpsLiveRefresh generatedAt={d?.generatedAt} auto={false} />}>
      {!d && <Notice tone="danger">Could not load the summary counts. Press Refresh to try again.</Notice>}

      <div className={GRID}>
        <OpsSummaryCard
          compact
          title="Help & Support"
          icon={Headset}
          tone="info"
          value={d ? support.openToday : null}
          caption="Open tickets raised today"
          href="/admin/support"
          badge={d ? queueBadge(support.openToday, support.urgentToday > 0 ? "danger" : "warning") : null}
          details={[
            { label: "Urgent", value: d ? support.urgentToday : null },
            { label: "All open", value: d ? support.openAll : null, href: "/admin/support" },
          ]}
        />
        <OpsSummaryCard
          compact
          title="Product Contribution Correction"
          icon={TrendingDown}
          tone="danger"
          value={d ? correction.lossMaking : null}
          caption="High priority: loss-making products"
          href="/admin/pricing/profitability-audit"
          badge={d ? queueBadge(correction.lossMaking, "danger") : null}
          details={[
            { label: "Below margin floor", value: d ? correction.belowFloor : null, href: "/admin/pricing/profitability-audit" },
            { label: "Proposals", value: d ? correction.proposalsOpen : null, href: "/admin/pricing/proposals?tab=open" },
          ]}
        />
        <OpsSummaryCard
          compact
          title="Return & Refund"
          icon={Undo2}
          tone="warning"
          value={returnsTotal}
          caption="Pending returns and refunds"
          href="/admin/returns?status=Pending"
          badge={d ? queueBadge(returnsTotal) : null}
          details={[
            { label: "Returns", value: d ? returns.pendingReturns : null, href: "/admin/returns?status=Pending" },
            { label: "Refunds", value: d ? returns.pendingRefunds : null, href: "/admin/refunds?status=Pending" },
          ]}
        />
        <OpsSummaryCard
          compact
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
          compact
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
          compact
          title="RTO Orders"
          icon={RotateCcw}
          tone="danger"
          value={todayValue(d, "rto")}
          caption="Orders marked RTO today (not yet back with the seller)"
          href={ordersHref("RTO")}
          badge={d ? queueBadge(todayValue(d, "rto"), "danger") : null}
          details={[...ageingRows(d, "rto", orders.rtoActive), { label: "RTO delivered", value: d ? orders.rtoDelivered : null, href: ordersHref("RTO Delivered") }]}
        />
        <OpsSummaryCard
          compact
          className="sm:col-span-2"
          title="Stuck Shipments"
          icon={Hourglass}
          tone="danger"
          value={d ? stuck.total : null}
          caption="Out for delivery, in transit or RTO with no status change for over 7 days: follow up with the courier"
          badge={d ? queueBadge(stuck.total, "danger") : null}
          details={stuckRows}
          detailsColumns={3}
        />
        <OpsSummaryCard
          compact
          title="Sales Pitch Products"
          icon={Presentation}
          tone="success"
          value={d ? products.salesPitch : null}
          caption="Products available for sales pitching"
          href="/admin/products/with-services?service=sales"
          badge={d ? { label: "Sales pitch service", tone: "success" } : null}
        />
        <OpsSummaryCard
          compact
          title="Marketing Products"
          icon={Megaphone}
          tone="brand"
          value={d ? products.marketing : null}
          caption="Products assigned for marketing activities"
          href="/admin/marketing/products-with-services"
          badge={d ? { label: "Marketing services", tone: "brand" } : null}
        />
      </div>
    </OrdersSummaryPanel>
  );
}
