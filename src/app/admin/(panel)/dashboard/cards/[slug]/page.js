import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { checkPermission } from "@/lib/auth/session";
import { can, canCard, canExport } from "@/lib/auth/permissions";
import { exportDashboardCardAction } from "@/lib/actions/admin/dashboard";
import { ApiError } from "@/lib/api";
import { dashboardFilterHref, getDashboardCard, getMainDashboard } from "@/lib/services/admin/main-dashboard";
import { getOrderStatusSummary, snapshotHash } from "@/lib/services/admin/order-status";
import { formatINR, formatNumber } from "@/lib/format";
import { PageHeader, StatCard } from "@/components/ui/page";
import { ButtonLink } from "@/components/ui/button";
import { ApiUnavailable, PermissionDenied } from "@/components/ui/states";
import { DataTable } from "@/components/data-table/data-table";
import { DashboardFilters } from "@/components/admin/dashboard/dashboard-filters";
import { MiniTable } from "@/components/admin/dashboard/range-switch";

const PAGE_SIZES = [20, 25, 50, 100];
// Status cards now open the Order Analytics V2.0 lists (one bucket per sub-order), the same records the dashboard counts.
// Mirrors STATUS_CARD_DRILLS in the API (dashboard-cards.service.js).
const STATUS_CARD_DRILLS = {
  "sub-orders": "total",
  "accepted-orders": "total",
  shipped: "active",
  "delivered-orders": "delivered",
  "rejected-orders": "rejected",
  "cancelled-orders": "cancelled",
  "rto-orders": "rto",
};
const STATUS_OPTIONS = [
  { value: "Delivered", label: "Delivered" },
  { value: "Shipped", label: "Shipped" },
  { value: "In Transit", label: "In Transit" },
  { value: "Manifested", label: "Manifested" },
  { value: "Placed", label: "Placed" },
  { value: "Cancelled", label: "Cancelled" },
  { value: "RTO", label: "RTO" },
  { value: "Rejected", label: "Rejected" },
];
const PAYMENT_OPTIONS = [
  { value: "partial", label: "Partial" },
  { value: "prepaid", label: "Prepaid" },
  { value: "cod", label: "COD" },
];
const WIDE = new Set(["product", "products", "email", "customer", "seller", "salesman", "agent"]);

export async function generateMetadata({ params }) {
  const { slug } = await params;
  return { title: titleFromSlug(slug) };
}

function titleFromSlug(slug) {
  return String(slug || "")
    .split("-")
    .filter(Boolean)
    .map((part) => (part === "b2c" || part === "b2b" || part === "pg" || part === "rto" || part === "tcs" || part === "cod" ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1)))
    .join(" ");
}

const pctText = (v) => (v == null || Number.isNaN(Number(v)) ? "—" : `${v}%`);
const courier = (d, name) => d.shipping.couriers.find((c) => c.name === name);
const mode = (d, name) => d.paymentModes.find((m) => m.mode === name);
const modeTotals = (m) => (m ? [{ label: `${m.mode} share`, value: `${m.pct}%` }, { label: `${m.mode} value`, value: formatINR(m.value) }, { label: "Sub-orders", value: formatNumber(m.count) }] : []);

// Headline figures for each card, taken from the main dashboard so they match the card exactly.
const TOTALS = {
  "total-sales-b2c": (d) => [
    { label: "Total sales (B2C)", value: formatINR(d.sales.salesB2C), delta: d.deltas.salesB2C, hint: "Live sales value", tone: "brand" },
    { label: "Total orders", value: formatNumber(d.orders.total), delta: d.deltas.totalOrders, hint: "Parent orders", tone: "neutral" },
    { label: "Sub-orders", value: formatNumber(d.orders.subOrders), hint: "All sub-order items", tone: "info", status: "" },
    { label: "Delivered", value: formatNumber(d.orders.delivered), hint: formatINR(d.orders.deliveredGross), tone: "success", status: "Delivered" },
    { label: "Shipped", value: formatNumber(d.orders.shipped), hint: d.orders.shippedAmount ? formatINR(d.orders.shippedAmount) : `${pctText(d.orders.shippedPct)} of sub-orders`, tone: "info", status: "Shipped" },
    { label: "Cancelled", value: formatNumber(d.orders.cancelled), hint: d.orders.cancelledAmount ? formatINR(d.orders.cancelledAmount) : pctText(d.orders.cancellationRate), tone: "danger", status: "Cancelled" },
    { label: "RTO orders", value: formatNumber(d.orders.rto), hint: pctText(d.orders.rtoRate), tone: "warning", status: "RTO" },
    { label: "RTO amount", value: formatINR(d.orders.rtoAmount || d.sales.rtoCharges || 0), hint: d.sales.rtoCharges ? `Freight: ${formatINR(d.sales.rtoCharges)}` : `${formatNumber(d.orders.rto)} RTO orders`, tone: "warning", status: "RTO" },
  ],
  "total-sales-b2b": (d) => [{ label: "Total sales (B2B)", value: formatINR(d.sales.salesB2B), delta: d.deltas.salesB2B }],
  "total-revenue": (d) => [{ label: "Total revenue", value: formatINR(d.sales.totalRevenue), delta: d.deltas.totalRevenue }],
  "seller-payout": (d) => [{ label: "Seller payout", value: formatINR(d.sales.sellerPayout) }],
  "platform-revenue": (d) => [{ label: "Platform revenue", value: formatINR(d.sales.platformRevenue) }],
  "shipping-charges": (d) => [{ label: "Shipping charges", value: formatINR(d.sales.shippingCharges) }],
  "pg-charges": (d) => [{ label: "PG charges", value: formatINR(d.sales.pgCharges) }],
  "prepaid-partial": (d) => [{ label: "Prepaid / partial", value: formatINR(d.sales.prepaidPartial) }],
  tcs: (d) => [{ label: "TCS", value: formatINR(d.sales.tcs) }],
  "rto-charges": (d) => [{ label: "RTO charges", value: formatINR(d.sales.rtoCharges) }, { label: "Parcels charged", value: formatNumber(d.sales.rtoSubOrders), hint: "Returned parcels with freight, by RTO date" }],
  "total-orders": (d) => [{ label: "Total orders", value: formatNumber(d.orders.total), delta: d.deltas.totalOrders }],
  "accepted-orders": (d) => [{ label: "Accepted", value: formatNumber(d.orders.accepted) }],
  "rejected-orders": (d) => [{ label: "Rejected", value: formatNumber(d.orders.rejected) }],
  "sub-orders": (d) => [{ label: "Sub-orders", value: formatNumber(d.orders.subOrders) }],
  shipped: (d) => [{ label: "Shipped", value: formatNumber(d.orders.shipped) }],
  "delivered-orders": (d) => [{ label: "Delivered", value: formatNumber(d.orders.delivered) }, { label: "Delivered gross", value: formatINR(d.orders.deliveredGross) }],
  "delivered-gross": (d) => [{ label: "Delivered gross", value: formatINR(d.orders.deliveredGross), delta: d.deltas.deliveredGross }, { label: "AOV (delivered)", value: formatINR(d.orders.aovDelivered) }],
  "cancelled-orders": (d) => [{ label: "Cancelled sub-orders", value: formatNumber(d.orders.cancelled) }, { label: "Cancellation rate", value: pctText(d.orders.cancellationRate) }],
  "rto-orders": (d) => [{ label: "RTO sub-orders", value: formatNumber(d.orders.rto) }, { label: "RTO rate", value: pctText(d.orders.rtoRate) }],
  "rto-rate": (d) => [{ label: "RTO rate (event dates)", value: pctText(d.orders.rtoRate), hint: "TRTO ÷ (TIN + TOFD + TD + TRTO)" }, { label: "RTO (TRTO)", value: formatNumber(d.orders.rtoRateBreakdown?.rto ?? 0), hint: "By RTO date" }, { label: "TIN + TOFD + TD + TRTO", value: formatNumber(d.orders.rtoRateBreakdown?.base ?? 0), hint: "Each by its own date" }],
  "new-orders": (d) => [{ label: "New order %", value: `${d.orders.newOrderPct}%` }],
  "repeat-orders": (d) => [{ label: "Repeat orders", value: formatNumber(d.orders.repeatOrders) }],
  "repeat-customers": (d) => [{ label: "Repeat customer %", value: `${d.orders.repeatCustomerPct}%` }],
  delhivery: (d) => [{ label: "Delhivery shipments", value: formatNumber(courier(d, "Delhivery")?.shipments ?? 0) }],
  shiprocket: (d) => [{ label: "Shiprocket shipments", value: formatNumber(courier(d, "Shiprocket")?.shipments ?? 0) }],
  "average-shipping": (d) => [{ label: "Average delivery time", value: `${d.shipping.avgDays} days` }, { label: "Average shipping fee", value: formatINR(d.shipping.avgAmount) }],
  "top-products": (d) => [{ label: "Top product (units)", value: formatNumber(d.marketplace.topProduct?.units ?? 0), hint: d.marketplace.topProduct?.name }],
  "top-locations": (d) => [{ label: "Top location (orders)", value: formatNumber(d.marketplace.topLocation?.orders ?? 0), hint: d.marketplace.topLocation ? `${d.marketplace.topLocation.city}, ${d.marketplace.topLocation.state}` : undefined }],
  "unique-visitors": (d) => [{ label: "Unique visitors", value: formatNumber(d.customers.uniqueVisitors), delta: d.customers.uniqueVisitorsPct }],
  // visitorTracking.tracked === false: the period is before visitor tracking started (no data, not 0 visitors).
  "web-visitors": (d) => d.customers.visitorTracking?.tracked === false
    ? [{ label: "Web unique visitors", value: "Not tracked", hint: d.customers.visitorTracking.since ? `Visitor tracking started ${d.customers.visitorTracking.since}` : undefined }]
    : [{ label: "Web unique visitors", value: formatNumber(d.customers.visitorTracking ? d.customers.webUniqueVisitors : (d.customers.webUniqueVisitors ?? d.customers.uniqueVisitors)), delta: d.customers.visitorTracking ? d.customers.webUniqueVisitorsPct : (d.customers.webUniqueVisitorsPct ?? d.customers.uniqueVisitorsPct) }],
  "page-views": (d) => d.customers.visitorTracking?.tracked === false
    ? [{ label: "Total page views", value: "Not tracked", hint: d.customers.visitorTracking.since ? `Visitor tracking started ${d.customers.visitorTracking.since}` : undefined }]
    : [{ label: "Total page views", value: formatNumber(d.customers.totalPageViews ?? 0), delta: d.customers.totalPageViewsPct }],
  "new-registrations": (d) => [{ label: "New registrations", value: formatNumber(d.customers.registrations), delta: d.customers.registrationsPct }],
  "ordering-customers": (d) => [{ label: "Ordering customers", value: formatNumber(d.customers.ordering) }],
  "prepaid-orders": (d) => modeTotals(mode(d, "Prepaid")),
  "partial-orders": (d) => modeTotals(mode(d, "Partial")),
  "cod-orders": (d) => modeTotals(mode(d, "COD")),
};

/*
 * Total sales (B2C): the sub-order status tiles use the Order Analytics V2.0 figures (each sub-order once)
 * and open the exact records behind each count, like the main dashboard cards.
 */
function statusTiles(status, query) {
  const T = status.totals.subOrders;
  const b = Object.fromEntries(status.buckets.map((x) => [x.key, x]));
  const href = (drill) => {
    const base = dashboardFilterHref(`/admin/dashboard/order-status/${drill}`, query);
    return `${base}${base.includes("?") ? "&" : "?"}snap=${snapshotHash(status.snapshot.id)}`;
  };
  const share = (n) => (T > 0 ? `${((n / T) * 100).toFixed(2)}% of sub-orders` : "N/A");
  return [
    { label: "Sub-orders", value: formatNumber(T), hint: "One per seller in an order", tone: "info", href: href("total") },
    { label: "Delivered", value: formatNumber(b.D.count), hint: share(b.D.count), tone: "success", href: href("delivered") },
    { label: "Active shipments", value: formatNumber(status.overview.activeShipments), hint: `In Transit + OFD · ${share(status.overview.activeShipments)}`, tone: "info", href: href("active") },
    { label: "Cancelled", value: formatNumber(b.C.count), hint: share(b.C.count), tone: "danger", href: href("cancelled") },
    { label: "RTO", value: formatNumber(b.R.count), hint: share(b.R.count), tone: "warning", href: href("rto") },
  ];
}

function cardTotals(slug, dashboard, recordCount, query = {}, status = null) {
  let totals = [];
  try {
    totals = (dashboard && TOTALS[slug]?.(dashboard)) || [];
  } catch {
    totals = [];
  }
  if (slug === "total-sales-b2c" && status?.applicable) {
    // Replace the old status tiles (Sub-orders, Delivered, Shipped, Cancelled, RTO orders); keep the money tiles.
    const OLD = new Set(["Sub-orders", "Delivered", "Shipped", "Cancelled", "RTO orders"]);
    const keep = totals.filter((t) => !OLD.has(t.label));
    const tiles = statusTiles(status, query);
    totals = [...keep.slice(0, 2), ...tiles, ...keep.slice(2)];
  }
  if (slug === "total-sales-b2c") {
    const curStatus = String(query?.status || "").trim().toLowerCase();
    totals = totals.map((t) => {
      if (t.status === undefined || (status?.applicable && t.label !== "RTO amount")) return t;
      const isActive = t.status ? curStatus === t.status.toLowerCase() : !curStatus;
      return {
        ...t,
        href: dashboardFilterHref("/admin/dashboard/cards/total-sales-b2c", { ...query, status: t.status }),
        active: isActive,
      };
    });
  }
  if (recordCount != null) totals = [...totals, { label: "Records", value: formatNumber(recordCount), hint: "Rows in this list", tone: "neutral" }];
  return totals;
}

function orderHref(row, allowOrders, allowB2B) {
  if (!row.orderId) return "";
  if (row.channel === "SP" && allowB2B) return `/admin/b2b/orders/${encodeURIComponent(row.orderId)}`;
  if (row.channel === "B2B" || row.channel === "SP") return "";
  if (allowOrders) return `/admin/orders/${encodeURIComponent(row.orderId)}`;
  return "";
}

function tableColumns(columns) {
  return (columns || []).map((column) => {
    const next = { key: column.key, label: column.label, align: column.align, wrap: WIDE.has(column.key) };
    if (column.key === "orderId") {
      next.type = "mono";
      next.href = "{orderHref}";
      next.wrap = true;
    } else if (column.key === "awb") {
      next.type = "mono";
      next.href = "{trackingUrl}";
      next.wrap = true;
    } else if (column.key === "customerMobile" || column.key === "altMobile") {
      next.type = "mono";
      next.wrap = false;
    } else if (column.key === "status") next.type = "status";
    else if (column.kind === "money") next.type = "currency";
    else if (column.kind === "date") next.type = "datetime";
    else if (column.kind === "percent") next.type = "percent";
    else if (column.align === "right") next.type = "number";
    return next;
  });
}

export default async function DashboardCardPage({ params, searchParams }) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,40}$/.test(slug || "")) notFound();
  const query = await searchParams;
  if (STATUS_CARD_DRILLS[slug]) redirect(dashboardFilterHref(`/admin/dashboard/order-status/${STATUS_CARD_DRILLS[slug]}`, query));
  const { user, allowed } = await checkPermission("dashboard.main");
  if (!allowed || !canCard(user, slug)) {
    return (
      <>
        <PageHeader title={titleFromSlug(slug)} />
        <PermissionDenied module={!allowed ? "the main dashboard" : "this dashboard card"} />
      </>
    );
  }

  let data;
  // The main dashboard supplies the card's headline total and filter options; the card list still loads if it fails.
  const dashboardPromise = getMainDashboard(query, user).catch(() => null);
  const statusPromise = slug === "total-sales-b2c" ? getOrderStatusSummary(query, user).catch(() => null) : null;
  try {
    data = await getDashboardCard(slug, query, user);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.code === "DASHBOARD_CARD_NOT_FOUND")) notFound();
    return (
      <>
        <PageHeader title={titleFromSlug(slug)} />
        <ApiUnavailable error={error} what="this dashboard card" />
      </>
    );
  }

  const dashboard = await dashboardPromise;
  const totals = cardTotals(slug, dashboard, data.total, query, await statusPromise);
  const allowOrders = can(user, "orders");
  const allowB2B = can(user, "b2b.orders");

  return (
    <>
      <PageHeader
        title={data.title}
        description={data.period}
        actions={<ButtonLink href={dashboardFilterHref("/admin/dashboard", query)} variant="secondary" size="sm">Back to dashboard</ButtonLink>}
      />
      {dashboard?.filters && (
        <DashboardFilters values={dashboard.filters.values} options={dashboard.filters.options} label={dashboard.filters.label} />
      )}
      {totals.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-8">
          {totals.map((t) => (
            <StatCard key={t.label} label={t.label} value={t.value} delta={t.delta} hint={t.hint ?? data.period} href={t.href} tone={t.tone ?? (t.label === "Records" ? "neutral" : "brand")} className={t.active ? "ring-2 ring-brand-600 bg-brand-50/50" : undefined} />
          ))}
        </div>
      )}
      {data.salesmen && data.salesmen.length > 0 && (
        <div className="mb-6 rounded-xl border border-line bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5 bg-surface-muted/70">
            <div>
              <h3 className="text-sm font-bold text-ink tracking-tight">Sales person breakdown</h3>
              <p className="text-xs text-ink-muted">Orders and sales volume grouped by sales agent for {data.period}</p>
            </div>
            <div className="flex items-center gap-2">
              {query?.q && (
                <Link
                  href={dashboardFilterHref("/admin/dashboard/cards/total-sales-b2c", { ...query, q: "" })}
                  className="text-xs text-brand-700 hover:text-brand-900 font-medium underline mr-1"
                >
                  Clear filter ({query.q})
                </Link>
              )}
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200/60">
                {data.salesmen.length} sales persons
              </span>
            </div>
          </div>
          <MiniTable
            rows={data.salesmen.map((s) => ({ ...s, id: s.salesman, isSelected: Boolean(query?.q && String(query.q).toLowerCase() === s.salesman.toLowerCase()) }))}
            columns={[
              { key: "sno", label: "S.No.", render: (s) => <span className="font-mono text-xs text-ink-muted">{s.sno}</span> },
              {
                key: "salesman",
                label: "Sales person",
                render: (s) => (
                  <Link
                    href={dashboardFilterHref("/admin/dashboard/cards/total-sales-b2c", {
                      ...query,
                      q: s.isSelected ? "" : s.salesman === "Unassigned" ? "" : s.salesman,
                    })}
                    className={`text-ink hover:text-brand-700 hover:underline ${s.isSelected ? "font-semibold" : "font-medium"}`}
                  >
                    {s.salesman}
                    {s.isSelected && <span className="ml-2 text-xs font-normal text-brand-600">(filtering sub-orders)</span>}
                  </Link>
                ),
              },
              { key: "orders", label: "Orders", align: "right", render: (s) => <span className={`font-mono text-ink-soft ${s.isSelected ? "font-semibold" : ""}`}>{formatNumber(s.orders)}</span> },
              { key: "revenue", label: "Sales", align: "right", render: (s) => <span className="font-semibold text-ink tabular-nums">{formatINR(s.revenue)}</span> },
            ]}
          />
        </div>
      )}
      <DataTable
        id={slug}
        rowKey="rowKey"
        columns={tableColumns(data.columns)}
        pageSizes={PAGE_SIZES}
        columnFilters={true}
        search={
          slug === "web-visitors"
            ? "Search visitor name, phone, device, or state..."
            : slug === "page-views"
            ? "Search page title, URL path, or type..."
            : slug === "new-registrations"
            ? "Search customer name, mobile, email, city, or state..."
            : "Search order ID, customer, mobile, AWB, product, agent, seller..."
        }
        filters={
          slug === "total-sales-b2c"
            ? [
                { key: "status", label: "Status", options: STATUS_OPTIONS },
                ...((data.salesmen || []).length > 0
                  ? [{
                      key: "agent",
                      label: "Agent",
                      options: (data.salesmen || [])
                        .filter((s) => s.salesman && s.salesman !== "—")
                        .map((s) => ({ value: s.salesman, label: s.salesman })),
                    }]
                  : []),
                { key: "payment", label: "Payment", options: PAYMENT_OPTIONS },
              ]
            : []
        }
        onExport={canExport(user) ? exportDashboardCardAction.bind(null, slug) : undefined}
        exportName={`dashboard-${slug}`}
        emptyTitle="No records in this period."
        emptyDescription="Try another period or status from the filters."
        data={{
          rows: (data.rows || []).map((row, index) => ({ ...row, rowKey: `${row.id ?? row.orderId ?? "row"}-${index}`, orderHref: orderHref(row, allowOrders, allowB2B) })),
          total: data.total,
          page: data.page,
          pageSize: data.pageSize,
          pageCount: data.pageCount,
        }}
      />
    </>
  );
}
