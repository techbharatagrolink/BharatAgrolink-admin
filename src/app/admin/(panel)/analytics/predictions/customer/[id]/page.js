import Link from "next/link";
import { ArrowLeft, Route, UserRound } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { getCustomer360 } from "@/lib/services/admin/parity/crm";
import { can } from "@/lib/auth/permissions";
import {
  formatDate,
  formatDateTime,
  formatINR,
  formatNumber,
} from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Notice, StatCard, StatGrid } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Gauge, RISK_ZONES, SCORE_ZONES } from "@/components/charts/gauge";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { Customer360View } from "@/components/admin/crm/customer-360";
import {
  AnalyticsLoadState,
  analyticsPage,
} from "@/components/admin/analytics/analytics-parts";

export const metadata = { title: "Customer AI Profile" };

const TYPE_TONE = {
  guest: "neutral",
  registered: "info",
  first_time: "info",
  repeat: "brand",
  loyal: "success",
};
const BAND_TONE = {
  excellent: "success",
  good: "brand",
  fair: "warning",
  poor: "danger",
};
const RISK_TONE = { high: "danger", medium: "warning", low: "success" };
const RISK_LABEL = { high: "High", medium: "Medium", low: "Low" };
const OUTCOME = {
  open: ["In progress", "info"],
  delivered: ["Delivered", "success"],
  rto: ["RTO", "danger"],
  cancelled: ["Cancelled", "neutral"],
};
const PAYMENT = {
  cod: "COD",
  partial: "Part-paid",
  prepaid: "Prepaid",
  online: "Prepaid",
};
const SOURCE = {
  model: "AI model",
  history: "From their order history",
  estimated: "Estimated from their segment",
};
/** Screens that may open Customer 360 (same list as its own page); the API still decides what is shown. */
const CUSTOMER_360_FROM = [
  "crm.tracking",
  "customers",
  "orders",
  "crm.leads",
  "crm.agentLeads",
];

const pct = (v) =>
  v == null ? null : Math.min(99, Math.max(1, Math.round(v * 100)));
const VIEWS = [
  { value: "all", label: "Everything" },
  { value: "sales", label: "Sales View" },
  { value: "ops", label: "Operations View" },
];
const digits = (v) => String(v ?? "").replace(/\D/g, "");
/** wa.me needs the country code: a 10-digit Indian mobile gets 91 in front. */
const waNumber = (v) => {
  const d = digits(v);
  return d.length === 10 ? `91${d}` : d;
};
const productUrl = (slug) =>
  slug ? `https://bharatagrolink.com/product/${slug}` : null;

function Actions({ title, items, tone }) {
  return (
    <div
      className={`min-w-0 rounded-lg border px-3 py-2.5 ${tone === "ops" ? "border-warning-ink/20 bg-warning-bg/50" : "border-brand-600/20 bg-brand-50/60"}`}
    >
      <p className="text-xs font-semibold text-ink">{title}</p>
      {items?.length ? (
        <ol className="mt-1 list-decimal space-y-1 pl-4 text-sm text-ink">
          {items.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ol>
      ) : (
        <p className="mt-1 text-sm text-ink-muted">Nothing to do right now.</p>
      )}
    </div>
  );
}

/** Mobile (Call / WhatsApp), alternate mobile, address, crop: for both teams. */
function ContactCard({ contact, name }) {
  const a = contact.address;
  const place = a
    ? [a.city, a.district, a.state]
        .filter(Boolean)
        .filter((v, i, all) => all.indexOf(v) === i)
        .join(", ")
    : "";
  return (
    <Card className="mb-4">
      <CardHeader
        title="Contact"
        description={
          a?.source ? `Address: ${a.source.toLowerCase()}` : undefined
        }
      />
      <CardBody>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="min-w-0">
            <dt className="text-xs text-ink-muted">Mobile</dt>
            <dd className="mt-0.5">
              {contact.mobile ? (
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold tabular text-ink">
                    {contact.mobile}
                  </span>
                  <a
                    href={`tel:${digits(contact.mobile)}`}
                    className="rounded-md border border-line px-2 py-0.5 text-xs font-medium text-brand-700 hover:bg-surface-muted"
                  >
                    Call
                  </a>
                  <a
                    href={`https://wa.me/${waNumber(contact.mobile)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-md border border-line px-2 py-0.5 text-xs font-medium text-success-ink hover:bg-surface-muted"
                  >
                    WhatsApp
                  </a>
                </span>
              ) : (
                <span className="text-ink-muted">Not available</span>
              )}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-ink-muted">Alternate Mobile</dt>
            <dd className="mt-0.5 tabular text-ink">
              {contact.alternateMobile ?? (
                <span className="text-ink-muted">Not given</span>
              )}
            </dd>
          </div>
          <div className="min-w-0 lg:col-span-2">
            <dt className="text-xs text-ink-muted">
              Address
              {contact.deliveryName && contact.deliveryName !== name
                ? ` (deliver to ${contact.deliveryName})`
                : ""}
            </dt>
            <dd className="mt-0.5 break-words text-ink">
              {a ? (
                <>
                  {a.line && <span className="block">{a.line}</span>}
                  <span className="block text-ink-soft">
                    {place}
                    {a.pincode ? ` – ${a.pincode}` : ""}
                  </span>
                </>
              ) : (
                <span className="text-ink-muted">Not available</span>
              )}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-ink-muted">Crop</dt>
            <dd className="mt-0.5 text-ink">
              {contact.crop ?? (
                <span className="text-ink-muted">Not known</span>
              )}
            </dd>
          </div>
        </dl>
      </CardBody>
    </Card>
  );
}

/** What they buy, when they re-order, what they are interested in, what to suggest. */
function SalesCard({ sales, actions }) {
  return (
    <Card className="mb-4">
      <CardHeader
        title="Sales View"
        description="Who this customer is as a buyer, and what to offer them."
      />
      <CardBody className="space-y-4">
        <Actions title="Suggested actions for Sales" items={actions} />
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs text-ink-muted">Last order</dt>
            <dd className="mt-0.5 text-ink">
              {sales.lastOrderAt
                ? `${formatDate(sales.lastOrderAt)} (${formatNumber(sales.daysSinceLastOrder)} days ago)`
                : "No order yet"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Usually orders every</dt>
            <dd className="mt-0.5 text-ink">
              {sales.avgGapDays
                ? `${formatNumber(sales.avgGapDays)} days`
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Next order expected</dt>
            <dd className="mt-0.5 text-ink">
              {sales.nextOrderDue ? formatDate(sales.nextOrderDue) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Usual payment</dt>
            <dd className="mt-0.5 text-ink">
              {sales.preferredPayment ?? "—"}
              {sales.codShare != null ? (
                <span className="text-ink-muted">
                  {" "}
                  · COD {sales.codShare}% of orders
                </span>
              ) : null}
            </dd>
          </div>
        </dl>
        <div className="grid gap-4 lg:grid-cols-3">
          <ProductList
            title="Products they buy"
            empty="No orders yet."
            items={sales.topProducts.map((p) => ({
              ...p,
              note: `${formatNumber(p.orders)} order${p.orders === 1 ? "" : "s"} · last ${formatDate(p.lastBoughtAt)}`,
            }))}
          />
          <ProductList
            title="Looked at or carted, not ordered (30 days)"
            empty="Nothing recently."
            items={sales.interest.map((p) => ({
              ...p,
              note: p.cartAdds
                ? `Added to cart · ${formatDate(p.lastSeenAt)}`
                : `Viewed ${formatNumber(p.views)}× · ${formatDate(p.lastSeenAt)}`,
            }))}
          />
          <ProductList
            title="Suggest to them"
            empty="No suggestions yet."
            items={sales.suggestions.map((p) => ({
              ...p,
              note: p.price != null ? formatINR(p.price) : null,
            }))}
          />
        </div>
      </CardBody>
    </Card>
  );
}

function ProductList({ title, items, empty }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold text-ink">{title}</p>
      {items.length ? (
        <ul className="mt-1 divide-y divide-line rounded-lg border border-line">
          {items.map((p) => (
            <li key={p.id} className="px-3 py-1.5">
              {productUrl(p.slug) ? (
                <a
                  href={productUrl(p.slug)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block truncate text-sm text-brand-700 hover:underline"
                  title={p.name}
                >
                  {p.name}
                </a>
              ) : (
                <span
                  className="block truncate text-sm text-ink"
                  title={p.name}
                >
                  {p.name}
                </span>
              )}
              {p.note && (
                <span className="block text-xs text-ink-muted">{p.note}</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-ink-muted">{empty}</p>
      )}
    </div>
  );
}

/** Is it safe to ship: open orders with RTO risk and pickup wait, delivery record, pincode, address checks. */
function OpsCard({ ops, actions, exportable, customerId }) {
  const checks = [
    ["Alternate mobile", ops.addressChecks.alternateMobile],
    ["Full written address", ops.addressChecks.fullAddress],
    ["Valid pincode", ops.addressChecks.pincode],
    ["Map pin", ops.addressChecks.mapPin],
  ];
  return (
    <Card className="mb-4">
      <CardHeader
        title="Operations View"
        description="Is it safe to ship their orders, and what to check first."
      />
      <CardBody className="space-y-4">
        <Actions
          title="Suggested actions for Operations"
          items={actions}
          tone="ops"
        />
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs text-ink-muted">Delivery record</dt>
            <dd className="mt-0.5 text-ink">
              {ops.deliveryRecord
                ? `${formatNumber(ops.deliveryRecord.delivered)} delivered · ${formatNumber(ops.deliveryRecord.rto)} RTO · ${formatNumber(ops.deliveryRecord.cancelled)} cancelled`
                : "No orders yet"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">
              Their pincode’s RTO rate (last 12 months)
            </dt>
            <dd className="mt-0.5 text-ink">
              {ops.pincodeRto?.rate != null ? (
                <span
                  className={
                    ops.pincodeRto.rate >= 0.4
                      ? "font-semibold text-danger-ink"
                      : undefined
                  }
                >
                  {Math.round(ops.pincodeRto.rate * 100)}% of{" "}
                  {formatNumber(ops.pincodeRto.orders)} orders (
                  {ops.pincodeRto.pincode})
                </span>
              ) : ops.pincodeRto ? (
                `No finished orders yet (${ops.pincodeRto.pincode})`
              ) : (
                "—"
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Address checks</dt>
            <dd className="mt-0.5 flex flex-wrap gap-1">
              {checks.map(([label, ok]) => (
                <Badge key={label} tone={ok ? "success" : "warning"}>
                  {ok ? "✓" : "✗"} {label}
                </Badge>
              ))}
            </dd>
          </div>
        </dl>
        <div>
          <p className="mb-1 text-xs font-semibold text-ink">
            Open orders (last 60 days)
          </p>
          <MiniTable
            selectable
            remember={false}
            columnsButton
            columns={[
              {
                key: "orderId",
                label: "Order",
                render: (r) => (
                  <Link
                    href={`/admin/orders/${encodeURIComponent(r.orderId)}`}
                    className="font-medium text-brand-700 hover:underline"
                  >
                    {r.orderId}
                  </Link>
                ),
                exportValue: (r) => r.orderId,
              },
              {
                key: "placedAt",
                label: "Placed On",
                render: (r) => formatDateTime(r.placedAt),
                exportValue: (r) => r.placedAt,
              },
              {
                key: "value",
                label: "Value",
                render: (r) => formatINR(r.value),
                exportValue: (r) => r.value,
              },
              {
                key: "payment",
                label: "Payment",
                render: (r) => r.paymentMode ?? "—",
              },
              {
                key: "risk",
                label: "RTO Risk",
                render: (r) =>
                  r.band ? (
                    <Badge tone={RISK_TONE[r.band]}>
                      {pct(r.risk)}% · {RISK_LABEL[r.band]}
                    </Badge>
                  ) : (
                    <span className="text-ink-muted">Not scored</span>
                  ),
                exportValue: (r) => (r.risk == null ? "" : pct(r.risk)),
              },
              {
                key: "pickup",
                label: "Pickup",
                render: (r) =>
                  r.pickedUpAt ? (
                    `Picked up ${formatDateTime(r.pickedUpAt)}`
                  ) : r.pickupLate ? (
                    <Badge tone="danger">
                      Waiting {formatNumber(r.hoursWaitingForPickup)} h
                    </Badge>
                  ) : (
                    `Waiting ${formatNumber(r.hoursWaitingForPickup ?? 0)} h`
                  ),
                exportValue: (r) =>
                  r.pickedUpAt
                    ? `Picked up ${r.pickedUpAt}`
                    : `Waiting ${r.hoursWaitingForPickup ?? 0} h`,
              },
              {
                key: "courier",
                label: "Courier",
                render: (r) => r.courier ?? "—",
              },
              {
                key: "reasons",
                label: "Risk Reasons",
                wrap: true,
                render: (r) => (
                  <span className="text-xs text-ink-soft">
                    {r.reasons.join(" · ") || "—"}
                  </span>
                ),
                exportValue: (r) => r.reasons.join("; "),
              },
            ]}
            rows={ops.openOrders.map((o) => ({ id: o.orderId, ...o }))}
            empty="No open orders right now."
            exportName={
              exportable ? `customer-${customerId}-open-orders` : undefined
            }
          />
        </div>
      </CardBody>
    </Card>
  );
}

function Reasons({ title, items, empty }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold text-ink">{title}</p>
      {items?.length ? (
        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-ink-soft">
          {items.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-xs text-ink-muted">{empty}</p>
      )}
    </div>
  );
}

/** AI Predictions > a customer: AI Customer Score (300-900), RTO and churn risk, customer type, then all their data. */
export default async function CustomerAiProfilePage({ params, searchParams }) {
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId);
  const sp = (await searchParams) ?? {};
  const page = await analyticsPage({
    screen: "predictions",
    title: "Customer AI Profile",
    description:
      "AI score, RTO and churn risk, and everything about this customer.",
    searchParams: sp,
    range: false,
  });
  if (page.denied) return page.denied;

  const result = await loadAnalytics(
    page.user,
    `predictions/customer/${encodeURIComponent(id)}`,
  );
  const back = (
    <ButtonLink
      href="/admin/analytics/predictions"
      variant="ghost"
      size="sm"
      className="mb-3"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Back to AI Predictions
    </ButtonLink>
  );
  const blocked = AnalyticsLoadState({
    result,
    what: "this customer's AI profile",
  });
  if (blocked)
    return (
      <>
        {page.header(null)}
        {back}
        {blocked}
      </>
    );

  const d = result.data;
  const s = d.score;
  const h = d.history;

  // Customer 360 (order history, products, returns…) for admins who may open it there.
  let c360 = null;
  if (CUSTOMER_360_FROM.some((p) => can(page.user, p, "view"))) {
    try {
      c360 = await getCustomer360({ user: id }, page.user);
    } catch {
      c360 = null;
    }
  }

  const rtoPct = pct(d.rto.risk);
  const churnPct = pct(d.churn.risk);
  // Sales View / Operations View / Everything (?view=sales|ops); the team sections need the API's `work` part.
  const view = VIEWS.some((v) => v.value === sp.view) ? sp.view : "all";
  const work = d.work ?? null;
  const showSales = Boolean(work) && view !== "ops";
  const showOps = Boolean(work) && view !== "sales";
  const viewHref = (v) =>
    `/admin/analytics/predictions/customer/${encodeURIComponent(d.customer.id)}${v === "all" ? "" : `?view=${v}`}`;

  return (
    <>
      {page.header(null)}
      {back}

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-ink">
            {d.customer.name || "Customer"}
          </h2>
          <p className="font-mono text-xs break-all text-ink-muted">
            Customer ID {d.customer.id}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone={TYPE_TONE[d.type.key] ?? "neutral"}>
              {d.type.label}
            </Badge>
            {d.segment && (
              <Badge tone="neutral">Segment: {d.segment.label}</Badge>
            )}
            {d.rto.flagged && <Badge tone="danger">Frequent RTO</Badge>}
          </div>
        </div>
        <div className="ba-btn-row flex flex-wrap gap-2">
          <ButtonLink
            href={`/admin/analytics/visitors/${encodeURIComponent(d.customer.id)}`}
            variant="outline"
            size="sm"
          >
            <Route className="size-4" aria-hidden />
            Visitor Journey
          </ButtonLink>
          {d.customer.appUserId && (
            <ButtonLink
              href={`/admin/customers/${d.customer.appUserId}`}
              variant="outline"
              size="sm"
            >
              <UserRound className="size-4" aria-hidden />
              Customer Details
            </ButtonLink>
          )}
        </div>
      </div>

      {work && (
        <>
          <div
            className="ba-btn-row mb-4 flex flex-wrap gap-2"
            role="group"
            aria-label="View"
          >
            {VIEWS.map((v) => (
              <ButtonLink
                key={v.value}
                href={viewHref(v.value)}
                scroll={false}
                size="sm"
                variant={view === v.value ? "primary" : "outline"}
                aria-pressed={view === v.value}
              >
                {v.label}
              </ButtonLink>
            ))}
          </div>
          <ContactCard contact={work.contact} name={d.customer.name} />
          {showSales && (
            <SalesCard sales={work.sales} actions={work.actions.sales} />
          )}
          {showOps && (
            <OpsCard
              ops={work.operations}
              actions={work.actions.operations}
              exportable={page.exportable}
              customerId={d.customer.id}
            />
          )}
        </>
      )}

      <Card>
        <CardHeader
          title="AI Scores"
          description="Customer Score 300–900 (higher is better), and the AI’s chance of RTO and of no order in the next 180 days (lower is better)."
        />
        <CardBody>
          <div className="grid gap-6 md:grid-cols-3">
            <div className="md:border-r md:border-line md:pr-4">
              <Gauge
                label="Customer Score"
                value={s.score}
                min={s.min}
                max={s.max}
                zones={SCORE_ZONES}
                caption={s.band ? `${s.band.label}` : "Not enough data yet"}
                captionClassName={s.band ? undefined : "text-ink-muted"}
                size={240}
              />
              {s.band && (
                <div className="mt-1 flex justify-center">
                  <Badge tone={BAND_TONE[s.band.key] ?? "neutral"}>
                    {s.band.label}
                  </Badge>
                </div>
              )}
            </div>
            <div>
              <Gauge
                label="RTO Risk"
                value={rtoPct}
                min={0}
                max={100}
                zones={RISK_ZONES}
                display={rtoPct == null ? null : `${rtoPct}%`}
                caption={
                  d.rto.source
                    ? SOURCE[d.rto.source]
                    : "No delivered or returned orders yet"
                }
                captionClassName="text-ink-muted"
              />
              {d.rto.band && (
                <div className="mt-1 flex justify-center">
                  <Badge tone={RISK_TONE[d.rto.band]}>
                    {RISK_LABEL[d.rto.band]} RTO risk (latest order)
                  </Badge>
                </div>
              )}
            </div>
            <div>
              <Gauge
                label="Churn Risk"
                value={churnPct}
                min={0}
                max={100}
                zones={RISK_ZONES}
                display={churnPct == null ? null : `${churnPct}%`}
                caption={
                  d.churn.source ? SOURCE[d.churn.source] : "Not enough history"
                }
                captionClassName="text-ink-muted"
              />
              {d.churn.band && (
                <div className="mt-1 flex justify-center">
                  <Badge tone={RISK_TONE[d.churn.band]}>
                    {RISK_LABEL[d.churn.band]} churn risk
                  </Badge>
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 grid gap-4 border-t border-line pt-4 md:grid-cols-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink">
                How the Customer Score is made
              </p>
              <ul className="mt-1 space-y-1 text-xs text-ink-soft">
                {s.parts.map((p) => (
                  <li
                    key={p.key}
                    className="flex items-baseline justify-between gap-2"
                  >
                    <span className="min-w-0">{p.label}</span>
                    <span className="shrink-0 tabular text-ink">
                      {p.value == null
                        ? "no data"
                        : `${Math.round(p.value * 100)}% × ${Math.round(p.weight * 100)}% = ${p.points} pts`}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[11px] text-ink-muted">
                Score = 300 + points. Bands: 750+ Excellent · 650–749 Good ·
                550–649 Fair · below 550 Poor.
              </p>
            </div>
            <Reasons
              title="Why this RTO risk"
              items={d.rto.reasons}
              empty={
                d.rto.source === "history"
                  ? "Based on how many of their past orders were returned."
                  : "No recent order scored."
              }
            />
            <Reasons
              title="Why this churn risk"
              items={d.churn.reasons}
              empty={
                d.churn.source === "estimated"
                  ? "Estimated from their segment (the churn model scores repeat customers only)."
                  : "—"
              }
            />
          </div>
        </CardBody>
      </Card>

      {h && (
        <StatGrid className="mt-4 xl:grid-cols-6">
          <StatCard
            label="Orders"
            value={formatNumber(h.orders)}
            hint={`${formatNumber(h.delivered)} delivered`}
            tone="brand"
          />
          <StatCard
            label="RTO / Cancelled"
            value={`${formatNumber(h.rto)} / ${formatNumber(h.cancelled)}`}
            tone={h.rto ? "danger" : "neutral"}
          />
          <StatCard
            label="Total Spend"
            value={formatINR(h.revenue)}
            tone="brand"
          />
          <StatCard
            label="First Order"
            value={formatDate(h.firstOrderAt)}
            tone="neutral"
          />
          <StatCard
            label="Last Order"
            value={formatDate(h.lastOrderAt)}
            hint={
              h.recencyDays == null
                ? undefined
                : `${formatNumber(h.recencyDays)} days ago`
            }
            tone="neutral"
          />
          <StatCard
            label="Engagement"
            value={`${formatNumber(h.engagement)} / 100`}
            hint={`RFM ${h.rfm.r ?? "–"}·${h.rfm.f ?? "–"}·${h.rfm.m ?? "–"}`}
            tone="info"
          />
        </StatGrid>
      )}

      {view !== "sales" && (
        <Card className="mt-4">
          <CardHeader
            title="Recent Orders: RTO Risk"
            description="The AI’s RTO risk for each of their recent orders, and what happened."
          />
          <MiniTable
            selectable
            remember={false}
            columnsButton
            columns={[
              {
                key: "orderId",
                label: "Order",
                render: (r) => (
                  <Link
                    href={`/admin/orders/${encodeURIComponent(r.orderId)}`}
                    className="font-medium text-brand-700 hover:underline"
                  >
                    {r.orderId}
                  </Link>
                ),
                exportValue: (r) => r.orderId,
              },
              {
                key: "placedAt",
                label: "Placed On",
                render: (r) => formatDateTime(r.placedAt),
                exportValue: (r) => r.placedAt,
              },
              {
                key: "value",
                label: "Order Value",
                render: (r) => formatINR(r.value),
                exportValue: (r) => r.value,
              },
              {
                key: "payment",
                label: "Payment",
                render: (r) => PAYMENT[r.paymentMode] ?? r.paymentMode ?? "—",
              },
              {
                key: "risk",
                label: "RTO Risk",
                render: (r) => (
                  <Badge tone={RISK_TONE[r.band] ?? "neutral"}>
                    {pct(r.risk)}% · {RISK_LABEL[r.band] ?? r.band}
                  </Badge>
                ),
                exportValue: (r) => pct(r.risk),
              },
              {
                key: "outcome",
                label: "Status",
                render: (r) => (
                  <Badge tone={OUTCOME[r.outcome]?.[1] ?? "neutral"}>
                    {OUTCOME[r.outcome]?.[0] ?? r.outcome}
                  </Badge>
                ),
                exportValue: (r) => OUTCOME[r.outcome]?.[0] ?? r.outcome,
              },
              {
                key: "reasons",
                label: "Reasons",
                wrap: true,
                render: (r) => (
                  <span className="text-xs text-ink-soft">
                    {r.reasons.join(" · ") || "—"}
                  </span>
                ),
                exportValue: (r) => r.reasons.join("; "),
              },
            ]}
            rows={d.orders.map((o) => ({ id: o.orderId, ...o }))}
            empty="No recent orders scored by the AI (it scores orders of the last 90 days)."
            exportName={
              page.exportable ? `customer-${d.customer.id}-rto-risk` : undefined
            }
          />
        </Card>
      )}

      <div className="mt-6">
        <h2 className="mb-3 text-base font-semibold text-ink">
          All Customer Data
        </h2>
        {c360?.eligible ? (
          <Customer360View data={c360} />
        ) : (
          <Notice tone="info">
            {c360 && !c360.eligible
              ? c360.reason ||
                "No full customer analysis is available for this customer."
              : "The full order history, products and returns are on the Customer 360 page, for admins with access to customers, orders or CRM."}
            {d.customer.id && (
              <>
                {" "}
                <Link
                  href={`/admin/crm/customer-360/${encodeURIComponent(d.customer.id)}`}
                  className="font-medium underline"
                >
                  Open Customer 360
                </Link>
              </>
            )}
          </Notice>
        )}
      </div>
    </>
  );
}
