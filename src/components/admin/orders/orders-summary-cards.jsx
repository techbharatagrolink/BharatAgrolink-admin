import { BadgeCheck, FileSignature, Headset, PackageCheck, Megaphone, PackageX, Presentation, RotateCcw, Route, TrendingDown, Truck, Undo2 } from "lucide-react";
import { getOperationsLiveDashboard } from "@/lib/services/admin/insights";
import { Notice } from "@/components/ui/page";
import { OpsSummaryCard } from "@/components/admin/operations/ops-summary-card";
import { OpsLiveRefresh } from "@/components/admin/operations/ops-live-refresh";
import { OrdersSummaryPanel } from "./orders-summary-panel";

/** "Needs action" while there is work in the queue, "All clear" when it is empty. */
const queueBadge = (count, tone = "warning") => (count > 0 ? { label: "Needs action", tone } : { label: "All clear", tone: "success" });


/**
 * Shipment cards: the main number is orders that ENTERED the status today (IST, from the stage's own event
 * date: out-for-delivery / in-transit / RTO date). These rows split the rest by how long ago they entered it,
 * then the total currently in it. Only rows an existing orders-list filter can show exactly are links.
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

/** All cards in one grid: 1 column on phones, up to 6 on wide screens (12 cards = 2 full rows). */
const GRID = "grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6";

/**
 * Live summary cards shown above the Manage Orders table: action queue, sellers, stock, shipments and seller
 * service products. Counts come from GET /admin/orders/summary-cards; shown to roles granted "orders.summary" (operations roles + super admin),
 * and on My Orders to every operations person.
 */
export async function OrdersSummaryCards({ user, ordersPath = "/admin/orders" }) {
  // ordersPath: where the order cards link to (My Orders passes /admin/my-orders: ops people have no Manage Orders).
  const ordersHref = (status) => `${ordersPath}?status=${encodeURIComponent(status)}`;
  const d = await getOperationsLiveDashboard(user);
  const support = d?.support ?? {};
  const correction = d?.correction ?? {};
  const returns = d?.returns ?? {};
  const orders = d?.orders ?? {};
  const products = d?.products ?? {};
  const sellers = d?.sellers ?? {};
  const stock = d?.stock ?? {};
  const returnsTotal = d ? (returns.pendingReturns ?? 0) + (returns.pendingRefunds ?? 0) : null;
  const sinceQs = returns.from ? `&from=${returns.from}` : "";
  const stockHref = (status) => `/admin/inventory/stock?status=${status}`;
  const pickup = d?.pickup ?? { total: null, byStatus: [] };

  return (
    <OrdersSummaryPanel refresh={<OpsLiveRefresh generatedAt={d?.generatedAt} auto={false} />}>
      {!d && <Notice tone="danger">Could not load the summary counts. Press Refresh to try again.</Notice>}

      <div className={GRID}>
        <OpsSummaryCard
          compact
          title="Help & Support"
          icon={Headset}
          tone="info"
          value={d ? support.openAll : null}
          caption="Open support tickets"
          href="/admin/support"
          badge={d ? queueBadge(support.openAll, support.urgentOpen > 0 ? "danger" : "warning") : null}
          details={[
            { label: "Raised today", value: d ? support.openToday : null },
            { label: "Urgent", value: d ? support.urgentOpen : null, tone: "danger" },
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
          caption={`Pending, requested in the last ${returns.windowDays ?? 30} days`}
          href={`/admin/returns?status=Pending${sinceQs}`}
          badge={d ? queueBadge(returnsTotal) : null}
          details={[
            { label: "Returns", value: d ? returns.pendingReturns : null, href: `/admin/returns?status=Pending${sinceQs}` },
            { label: "Refunds", value: d ? returns.pendingRefunds : null, href: `/admin/refunds?status=Pending${sinceQs}` },
          ]}
        />
        <OpsSummaryCard
          compact
          title="Seller KYC Pending"
          icon={BadgeCheck}
          tone="warning"
          value={d ? sellers.kycPending : null}
          caption="Sellers with no KYC document approved yet (GST, PAN, bank)"
          href="/admin/vendors?kyc=Pending"
          badge={d ? queueBadge(sellers.kycPending) : null}
          details={[
            { label: "Active sellers", value: d ? sellers.kycPendingActive : null },
            { label: "Partly verified", value: d ? sellers.kycPartial : null, href: "/admin/vendors?kyc=Partial" },
          ]}
        />
        <OpsSummaryCard
          compact
          title="Seller Agreement (SLA) Pending"
          icon={FileSignature}
          tone="warning"
          value={d ? sellers.agreementPending : null}
          caption="Sellers who have not accepted the current agreement"
          href="/admin/vendors/agreements?status=pending"
          badge={d ? queueBadge(sellers.agreementPending) : null}
          details={[{ label: "Active sellers", value: d ? sellers.agreementPendingActive : null }]}
        />
        <OpsSummaryCard
          compact
          title="Out of Stock"
          icon={PackageX}
          tone="danger"
          value={d ? stock.outOfStock : null}
          caption="Live stock items with nothing available to sell"
          href={stockHref("OUT_OF_STOCK")}
          badge={d ? queueBadge(stock.outOfStock, "danger") : null}
          details={[
            { label: "Critical", value: d ? stock.critical : null, href: stockHref("CRITICAL"), tone: "danger" },
            { label: "Low", value: d ? stock.lowStock : null, href: stockHref("LOW_STOCK") },
          ]}
        />
        <OpsSummaryCard
          compact
          title="Awaiting Pickup"
          icon={PackageCheck}
          tone="warning"
          value={d ? pickup.total : null}
          caption="Booked orders the courier has not collected yet"
          href={ordersHref("Pickup")}
          badge={d ? queueBadge(pickup.total) : null}
          details={pickup.byStatus.map((p) => ({ label: p.status, value: p.orders, href: ordersHref(p.status), tone: p.status === "Not Picked" ? "danger" : undefined }))}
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
          caption="Orders marked RTO today (by RTO date)"
          href={ordersHref("RTO")}
          badge={d ? queueBadge(todayValue(d, "rto"), "danger") : null}
          details={[...ageingRows(d, "rto", orders.rtoActive), { label: "RTO delivered", value: d ? orders.rtoDelivered : null, href: ordersHref("RTO Delivered") }]}
        />
        <OpsSummaryCard
          compact
          title="Sales Pitch Not Taken"
          icon={Presentation}
          tone="success"
          value={d ? products.salesPitch?.notTaken : null}
          caption="Active products without the sales pitch service"
          href="/admin/orders/sales-pitch-not-taken"
          badge={d ? queueBadge(products.salesPitch?.notTaken) : null}
          details={[
            { label: "Taken", value: d ? products.salesPitch?.taken : null, href: "/admin/products/with-services?service=sales" },
            { label: "Active products", value: d ? products.salesPitch?.active : null },
          ]}
        />
        <OpsSummaryCard
          compact
          title="Marketing Not Taken"
          icon={Megaphone}
          tone="brand"
          value={d ? products.marketing?.notTaken : null}
          caption="Active products without any marketing service"
          href="/admin/orders/marketing-not-taken"
          badge={d ? queueBadge(products.marketing?.notTaken) : null}
          details={[
            { label: "Taken", value: d ? products.marketing?.taken : null, href: "/admin/marketing/products-with-services" },
            { label: "Active products", value: d ? products.marketing?.active : null },
          ]}
        />
      </div>
    </OrdersSummaryPanel>
  );
}
