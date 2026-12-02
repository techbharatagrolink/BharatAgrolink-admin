import Link from "next/link";
import { ArrowLeft, CalendarCheck, CalendarClock, ExternalLink, MapPin, MessageCircle, Package, Phone, Repeat, Route, Sprout, UserRound, Wallet } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { getCustomer360 } from "@/lib/services/admin/parity/crm";
import { can } from "@/lib/auth/permissions";
import { formatDate, formatDateTime, formatINR, formatNumber } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Notice, StatCard } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Gauge, RISK_ZONES, SCORE_ZONES } from "@/components/charts/gauge";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { Customer360View } from "@/components/admin/crm/customer-360";
import { AnalyticsLoadState, analyticsPage } from "@/components/admin/analytics/analytics-parts";
import { ActionChecklist, CopyButton, ProfileTabs } from "./profile-ui";

export const metadata = { title: "Customer AI Profile" };

/*
 * Customer AI Profile (AI Predictions > a customer). What each viewer gets is decided by the API
 * (modules/analytics/analytics-teams.js): full-access admins everything; the Sales team churn and the sales part;
 * the Operations team RTO and the operations part; both teams contact, score and the last 10 orders. Sections whose
 * data the API left out are not drawn.
 */

const TYPE_TONE = { guest: "neutral", registered: "info", first_time: "info", repeat: "brand", loyal: "success" };
const BAND_TONE = { excellent: "success", good: "brand", fair: "warning", poor: "danger" };
const RISK_TONE = { high: "danger", medium: "warning", low: "success" };
const RISK_LABEL = { high: "High", medium: "Medium", low: "Low" };
const OUTCOME = { open: ["In progress", "info"], delivered: ["Delivered", "success"], rto: ["RTO", "danger"], cancelled: ["Cancelled", "neutral"] };
const PAYMENT = { cod: "COD", partial: "Part-paid", prepaid: "Prepaid", online: "Prepaid" };
const SOURCE = { model: "AI model", history: "From their order history", estimated: "Estimated from their segment" };
/** Screens that may open Customer 360 (same list as its own page); the API still decides what is shown. */
const CUSTOMER_360_FROM = ["crm.tracking", "customers", "orders", "crm.leads", "crm.agentLeads"];

const pct = (v) => (v == null ? null : Math.min(99, Math.max(1, Math.round(v * 100))));
const digits = (v) => String(v ?? "").replace(/\D/g, "");
/** wa.me needs the country code: a 10-digit Indian mobile gets 91 in front. */
const waNumber = (v) => (digits(v).length === 10 ? `91${digits(v)}` : digits(v));
const productUrl = (slug) => (slug ? `https://bharatagrolink.com/product/${slug}` : null);
const initials = (name) =>
  String(name || "C")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
const orderLink = (id) => `/admin/orders/${encodeURIComponent(id)}`;
const outcomeBadge = (o) => <Badge tone={OUTCOME[o]?.[1] ?? "neutral"}>{OUTCOME[o]?.[0] ?? o}</Badge>;

/** Name, ID, badges, quick actions and contact. */
function Hero({ d, contact }) {
  const a = contact?.address;
  const place = a ? [a.city, a.district, a.state].filter(Boolean).filter((v, i, all) => all.indexOf(v) === i).join(", ") : "";
  return (
    <Card>
      <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-lg font-bold text-brand-700" aria-hidden>
            {initials(d.customer.name)}
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold break-words text-ink sm:text-xl">{d.customer.name || "Customer"}</h2>
            <p className="flex flex-wrap items-center gap-1 font-mono text-xs break-all text-ink-muted">
              ID {d.customer.id} <CopyButton value={d.customer.id} label="Copy ID" />
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone={TYPE_TONE[d.type.key] ?? "neutral"}>{d.type.label}</Badge>
              {d.segment && <Badge tone="neutral">Segment: {d.segment.label}</Badge>}
              {d.rto.flagged && <Badge tone="danger">Frequent RTO · prefer prepaid</Badge>}
              {d.score?.band && <Badge tone={BAND_TONE[d.score.band.key] ?? "neutral"}>Score {d.score.score} · {d.score.band.label}</Badge>}
            </div>
          </div>
        </div>
        <div className="ba-btn-row flex flex-wrap gap-2 lg:justify-end">
          {contact?.mobile && (
            <>
              <ButtonLink href={`tel:${digits(contact.mobile)}`} size="sm" variant="primary">
                <Phone className="size-4" aria-hidden />
                Call
              </ButtonLink>
              <ButtonLink href={`https://wa.me/${waNumber(contact.mobile)}`} target="_blank" rel="noopener noreferrer" size="sm" variant="outline">
                <MessageCircle className="size-4" aria-hidden />
                WhatsApp
              </ButtonLink>
            </>
          )}
          <ButtonLink href={`/admin/analytics/visitors/${encodeURIComponent(d.customer.id)}`} variant="outline" size="sm">
            <Route className="size-4" aria-hidden />
            Journey
          </ButtonLink>
          {d.customer.appUserId && (
            <ButtonLink href={`/admin/customers/${d.customer.appUserId}`} variant="outline" size="sm">
              <UserRound className="size-4" aria-hidden />
              Details
            </ButtonLink>
          )}
        </div>
      </div>
      {contact && (
        <dl className="grid gap-x-6 gap-y-3 border-t border-line bg-surface-muted/40 px-4 py-3 text-sm sm:grid-cols-2 sm:px-5 lg:grid-cols-4">
          <div className="min-w-0">
            <dt className="text-xs text-ink-muted">Mobile</dt>
            <dd className="mt-0.5 flex flex-wrap items-center gap-1 font-semibold tabular text-ink">
              {contact.mobile ?? <span className="font-normal text-ink-muted">Not available</span>}
              <CopyButton value={contact.mobile} label="Copy" />
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-ink-muted">Alternate mobile</dt>
            <dd className="mt-0.5 tabular text-ink">{contact.alternateMobile ?? <span className="text-ink-muted">Not given</span>}</dd>
          </div>
          <div className="min-w-0 sm:col-span-2 lg:col-span-1">
            <dt className="flex items-center gap-1 text-xs text-ink-muted">
              <MapPin className="size-3" aria-hidden />
              Address{contact.deliveryName && contact.deliveryName !== d.customer.name ? ` (deliver to ${contact.deliveryName})` : ""}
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
            <dt className="flex items-center gap-1 text-xs text-ink-muted">
              <Sprout className="size-3" aria-hidden />
              Crop
            </dt>
            <dd className="mt-0.5 text-ink">{contact.crop ?? <span className="text-ink-muted">Not known</span>}</dd>
          </div>
        </dl>
      )}
    </Card>
  );
}

/** One meter with its reasons under a "Why?" fold. */
function GaugeCard({ title, gauge, badge, reasons, empty }) {
  return (
    <Card className="flex flex-col">
      <CardBody className="flex flex-1 flex-col items-center">
        {gauge}
        {badge && <div className="mt-1">{badge}</div>}
        {(reasons?.length || empty) && (
          <details className="group mt-3 w-full rounded-lg border border-line px-3 py-2 text-xs">
            <summary className="cursor-pointer font-medium text-ink select-none">Why? {title}</summary>
            {reasons?.length ? (
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-ink-soft">
                {reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-ink-muted">{empty}</p>
            )}
          </details>
        )}
      </CardBody>
    </Card>
  );
}

function Facts({ items }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0 rounded-lg bg-surface-muted/50 px-3 py-2">
          <dt className="text-xs text-ink-muted">{label}</dt>
          <dd className="mt-0.5 font-medium break-words text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Days from today (India) to a 'YYYY-MM-DD' day: negative when it has passed. */
const daysUntil = (day) => {
  const today = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((Date.parse(`${String(day).slice(0, 10)}T00:00:00Z`) - t) / 86_400_000);
};

/** A WhatsApp chat with this customer, with the product and its link already typed. */
const whatsappProduct = (mobile, p, intro) => {
  const url = productUrl(p.slug);
  const text = `Namaste! ${intro} ${p.name}${p.price != null ? ` – ${formatINR(p.price)}` : ""}${url ? `\n${url}` : ""}`;
  return `https://wa.me/${waNumber(mobile)}?text=${encodeURIComponent(text)}`;
};

function InsightTile({ icon: Icon, label, value, chip, children }) {
  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-line bg-surface p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
          <Icon className="size-3.5" aria-hidden />
          {label}
        </span>
        {chip}
      </div>
      <p className="mt-1.5 text-base font-semibold break-words text-ink">{value}</p>
      {children}
    </div>
  );
}

/** A product as a card: picture, today's price, stock, View and Send on WhatsApp. */
function ProductCardItem({ p, note, mobile, intro }) {
  const url = productUrl(p.slug);
  return (
    <li className="flex min-w-0 gap-3 rounded-xl border border-line bg-surface p-2.5 transition-shadow hover:shadow-sm">
      <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-muted">
        {p.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- product pictures from the storefront's image hosts
          <img src={p.image} alt="" className="size-full object-contain" loading="lazy" />
        ) : (
          <Package className="size-6 text-ink-muted" aria-hidden />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="line-clamp-2 text-sm font-medium text-ink" title={p.name}>
          {p.name}
        </p>
        <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-xs">
          {p.price != null && <span className="font-semibold text-ink">{formatINR(p.price)}</span>}
          {p.mrp != null && p.price != null && p.mrp > p.price && <span className="text-ink-muted line-through">{formatINR(p.mrp)}</span>}
          {p.listed === false ? <Badge tone="neutral">No longer listed</Badge> : p.inStock === false && <Badge tone="warning">Out of stock</Badge>}
        </p>
        {note && <p className="mt-0.5 text-xs text-ink-muted">{note}</p>}
        <div className="mt-auto flex flex-wrap gap-1.5 pt-1.5">
          {url && (
            <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-0.5 text-xs font-medium text-ink-soft hover:bg-surface-muted hover:text-ink">
              <ExternalLink className="size-3" aria-hidden />
              View
            </a>
          )}
          {mobile && url && p.inStock !== false && p.listed !== false && (
            <a href={whatsappProduct(mobile, p, intro)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md border border-success-ink/30 bg-success-bg px-2 py-0.5 text-xs font-medium text-success-ink hover:brightness-95">
              <MessageCircle className="size-3" aria-hidden />
              Send on WhatsApp
            </a>
          )}
        </div>
      </div>
    </li>
  );
}

function ProductSection({ title, hint, items, empty, mobile, intro, note, wide }) {
  return (
    <section className="min-w-0">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">
          {title} {items.length > 0 && <span className="font-normal text-ink-muted">({items.length})</span>}
        </h3>
        {hint && <span className="text-xs text-ink-muted">{hint}</span>}
      </div>
      {items.length ? (
        <ul className={`grid gap-2 ${wide ? "sm:grid-cols-2 xl:grid-cols-3" : ""}`}>
          {items.map((p) => (
            <ProductCardItem key={p.id} p={p} note={note?.(p)} mobile={mobile} intro={intro} />
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-sm text-ink-muted">{empty}</p>
      )}
    </section>
  );
}

function SalesPanel({ sales, mobile }) {
  const due = sales.nextOrderDue ? daysUntil(sales.nextOrderDue) : null;
  const dueChip =
    due == null ? null : due < 0 ? (
      <Badge tone="danger">Overdue {formatNumber(-due)} d</Badge>
    ) : due <= 14 ? (
      <Badge tone="warning">In {formatNumber(due)} d</Badge>
    ) : (
      <Badge tone="success">In {formatNumber(due)} d</Badge>
    );
  const since = sales.daysSinceLastOrder;
  const sinceChip = since == null ? null : <Badge tone={since > 180 ? "danger" : since > 90 ? "warning" : "success"}>{formatNumber(since)} d ago</Badge>;
  const cod = sales.codShare;
  return (
    <Card>
      <CardBody className="space-y-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <InsightTile icon={CalendarClock} label="Last order" value={sales.lastOrderAt ? formatDate(sales.lastOrderAt) : "No order yet"} chip={sinceChip} />
          <InsightTile icon={Repeat} label="Re-order cycle" value={sales.avgGapDays ? `Every ${formatNumber(sales.avgGapDays)} days` : "Not enough orders"} />
          <InsightTile icon={CalendarCheck} label="Next order expected" value={sales.nextOrderDue ? formatDate(sales.nextOrderDue) : "—"} chip={dueChip} />
          <InsightTile icon={Wallet} label="Usual payment" value={sales.preferredPayment ?? "—"}>
            {cod != null && (
              <div className="mt-1.5">
                <div className="flex h-1.5 overflow-hidden rounded-full bg-success-bg" aria-hidden>
                  <div className="h-full bg-warning-ink" style={{ width: `${cod}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-ink-muted">
                  COD {cod}% · Prepaid {100 - cod}%
                </p>
              </div>
            )}
          </InsightTile>
        </div>

        <div className={`grid gap-5 ${sales.interest.length ? "lg:grid-cols-2" : ""}`}>
          <ProductSection
            title="Products they buy"
            hint="Send a re-order link"
            items={sales.topProducts}
            empty="No orders yet."
            mobile={mobile}
            intro="Time to re-order?"
            note={(p) => `${formatNumber(p.orders)} order${p.orders === 1 ? "" : "s"} · last ${formatDate(p.lastBoughtAt)}`}
            wide={!sales.interest.length}
          />
          {sales.interest.length > 0 && (
            <ProductSection
              title="Looked at or carted, not ordered"
              hint="Last 30 days"
              items={sales.interest}
              mobile={mobile}
              intro="You were looking at"
              note={(p) => (p.cartAdds ? `Added to cart · ${formatDate(p.lastSeenAt)}` : `Viewed ${formatNumber(p.views)}× · ${formatDate(p.lastSeenAt)}`)}
            />
          )}
        </div>
        {!sales.interest.length && <p className="-mt-2 text-xs text-ink-muted">No products looked at or added to cart without ordering in the last 30 days.</p>}

        <ProductSection title="Suggest to them" hint="Based on what they and similar customers buy" items={sales.suggestions} empty="No suggestions yet." mobile={mobile} intro="Recommended for you:" wide />
      </CardBody>
    </Card>
  );
}

function OperationsPanel({ ops, exportable, customerId }) {
  const checks = [
    ["Alternate mobile", ops.addressChecks.alternateMobile],
    ["Full written address", ops.addressChecks.fullAddress],
    ["Valid pincode", ops.addressChecks.pincode],
    ["Map pin", ops.addressChecks.mapPin],
  ];
  const pin = ops.pincodeRto;
  return (
    <Card>
      <CardBody className="space-y-4">
        <Facts
          items={[
            ["Delivery record", ops.deliveryRecord ? `${formatNumber(ops.deliveryRecord.delivered)} delivered · ${formatNumber(ops.deliveryRecord.rto)} RTO · ${formatNumber(ops.deliveryRecord.cancelled)} cancelled` : "No orders yet"],
            [
              "Pincode RTO rate (12 months)",
              pin?.rate != null ? <span className={pin.rate >= 0.4 ? "text-danger-ink" : undefined}>{`${Math.round(pin.rate * 100)}% of ${formatNumber(pin.orders)} orders (${pin.pincode})`}</span> : pin ? `No finished orders yet (${pin.pincode})` : "—",
            ],
            [
              "Address checks",
              <span key="checks" className="flex flex-wrap gap-1">
                {checks.map(([label, ok]) => (
                  <Badge key={label} tone={ok ? "success" : "warning"}>
                    {ok ? "✓" : "✗"} {label}
                  </Badge>
                ))}
              </span>,
            ],
            ["Open orders", formatNumber(ops.openOrders.length)],
          ]}
        />
      </CardBody>
      <MiniTable
        selectable
        remember={false}
        columnsButton
        columns={[
          { key: "orderId", label: "Open Order", render: (r) => <Link href={orderLink(r.orderId)} className="font-medium text-brand-700 hover:underline">{r.orderId}</Link>, exportValue: (r) => r.orderId },
          { key: "placedAt", label: "Placed On", render: (r) => formatDateTime(r.placedAt), exportValue: (r) => r.placedAt },
          { key: "value", label: "Value", render: (r) => formatINR(r.value), exportValue: (r) => r.value },
          { key: "payment", label: "Payment", render: (r) => r.paymentMode ?? "—" },
          { key: "risk", label: "RTO Risk", render: (r) => (r.band ? <Badge tone={RISK_TONE[r.band]}>{pct(r.risk)}% · {RISK_LABEL[r.band]}</Badge> : <span className="text-ink-muted">Not scored</span>), exportValue: (r) => (r.risk == null ? "" : pct(r.risk)) },
          {
            key: "pickup",
            label: "Pickup",
            render: (r) => (r.pickedUpAt ? `Picked up ${formatDateTime(r.pickedUpAt)}` : r.pickupLate ? <Badge tone="danger">Waiting {formatNumber(r.hoursWaitingForPickup)} h</Badge> : `Waiting ${formatNumber(r.hoursWaitingForPickup ?? 0)} h`),
            exportValue: (r) => (r.pickedUpAt ? `Picked up ${r.pickedUpAt}` : `Waiting ${r.hoursWaitingForPickup ?? 0} h`),
          },
          { key: "courier", label: "Courier", render: (r) => r.courier ?? "—" },
          { key: "reasons", label: "Risk Reasons", wrap: true, render: (r) => <span className="text-xs text-ink-soft">{r.reasons.join(" · ") || "—"}</span>, exportValue: (r) => r.reasons.join("; ") },
        ]}
        rows={ops.openOrders.map((o) => ({ id: o.orderId, ...o }))}
        empty="No open orders right now."
        exportName={exportable ? `customer-${customerId}-open-orders` : undefined}
      />
    </Card>
  );
}

function OrderHistoryPanel({ orders, exportable, customerId }) {
  return (
    <Card>
      <CardHeader title="Order History" description="Their last 10 orders. Click an order to open it." />
      <MiniTable
        selectable
        remember={false}
        columnsButton
        columns={[
          { key: "orderId", label: "Order", render: (r) => <Link href={orderLink(r.orderId)} className="font-medium text-brand-700 hover:underline">{r.orderId}</Link>, exportValue: (r) => r.orderId },
          { key: "placedAt", label: "Placed On", render: (r) => formatDateTime(r.placedAt), exportValue: (r) => r.placedAt },
          { key: "products", label: "Products", wrap: true, render: (r) => <span className="text-xs text-ink-soft">{r.products.join(" · ")}{r.items > r.products.length ? ` +${r.items - r.products.length} more` : ""}</span>, exportValue: (r) => r.products.join("; ") },
          { key: "value", label: "Value", render: (r) => formatINR(r.value), exportValue: (r) => r.value },
          { key: "payment", label: "Payment", render: (r) => r.paymentMode ?? "—" },
          { key: "outcome", label: "Status", render: (r) => outcomeBadge(r.outcome), exportValue: (r) => OUTCOME[r.outcome]?.[0] ?? r.outcome },
        ]}
        rows={orders.map((o) => ({ id: o.orderId, ...o }))}
        empty="No orders yet."
        exportName={exportable ? `customer-${customerId}-orders` : undefined}
      />
    </Card>
  );
}

function OrderRiskPanel({ orders, exportable, customerId }) {
  return (
    <Card>
      <CardHeader title="RTO Risk of Recent Orders" description="The AI’s RTO risk for each order of the last 90 days, and what happened." />
      <MiniTable
        selectable
        remember={false}
        columnsButton
        columns={[
          { key: "orderId", label: "Order", render: (r) => <Link href={orderLink(r.orderId)} className="font-medium text-brand-700 hover:underline">{r.orderId}</Link>, exportValue: (r) => r.orderId },
          { key: "placedAt", label: "Placed On", render: (r) => formatDateTime(r.placedAt), exportValue: (r) => r.placedAt },
          { key: "value", label: "Value", render: (r) => formatINR(r.value), exportValue: (r) => r.value },
          { key: "payment", label: "Payment", render: (r) => PAYMENT[r.paymentMode] ?? r.paymentMode ?? "—" },
          { key: "risk", label: "RTO Risk", render: (r) => <Badge tone={RISK_TONE[r.band] ?? "neutral"}>{pct(r.risk)}% · {RISK_LABEL[r.band] ?? r.band}</Badge>, exportValue: (r) => pct(r.risk) },
          { key: "outcome", label: "Status", render: (r) => outcomeBadge(r.outcome), exportValue: (r) => OUTCOME[r.outcome]?.[0] ?? r.outcome },
          { key: "reasons", label: "Reasons", wrap: true, render: (r) => <span className="text-xs text-ink-soft">{r.reasons.join(" · ") || "—"}</span>, exportValue: (r) => r.reasons.join("; ") },
        ]}
        rows={orders.map((o) => ({ id: o.orderId, ...o }))}
        empty="No recent orders scored by the AI (it scores orders of the last 90 days)."
        exportName={exportable ? `customer-${customerId}-rto-risk` : undefined}
      />
    </Card>
  );
}

/** How the Customer Score is made (full access only: the API sends the parts to them alone). */
function ScorePanel({ s }) {
  return (
    <Card>
      <CardHeader title="How the Customer Score is made" description="Score = 300 + points. Bands: 750+ Excellent · 650–749 Good · 550–649 Fair · below 550 Poor." />
      <CardBody>
        <ul className="space-y-3">
          {s.parts.map((p) => (
            <li key={p.key}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="text-ink">{p.label}</span>
                <span className="tabular text-ink-soft">{p.value == null ? "no data" : `${Math.round(p.value * 100)}% × ${Math.round(p.weight * 100)}% = ${p.points} pts`}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-neutral-bg">
                <div className="h-full rounded-full bg-brand-600" style={{ width: `${p.value == null ? 0 : Math.round(p.value * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}

/** AI Predictions > a customer: who they are, the AI scores, what to do, and their orders. */
export default async function CustomerAiProfilePage({ params, searchParams }) {
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId);
  const sp = (await searchParams) ?? {};
  const page = await analyticsPage({ screen: "predictions", title: "Customer AI Profile", description: "AI score, RTO and churn risk, and what to do next for this customer.", searchParams: sp, range: false });
  if (page.denied) return page.denied;

  const result = await loadAnalytics(page.user, `predictions/customer/${encodeURIComponent(id)}`);
  const back = (
    <ButtonLink href="/admin/analytics/predictions" variant="ghost" size="sm" className="mb-3">
      <ArrowLeft className="size-4" aria-hidden />
      Back to AI Predictions
    </ButtonLink>
  );
  const blocked = AnalyticsLoadState({ result, what: "this customer's AI profile" });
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
  const work = d.work ?? null;
  const team = d.access?.team ?? page.access.team;
  const full = team === "full";
  const showSales = Boolean(work?.sales) && !full;
  const showOps = Boolean(work?.operations) && !full;

  // Customer 360 (full order history, products, returns): full-access admins with access to it; the teams get the
  // order history above instead.
  let c360 = null;
  if (full && CUSTOMER_360_FROM.some((p) => can(page.user, p, "view"))) {
    try {
      c360 = await getCustomer360({ user: id }, page.user);
    } catch {
      c360 = null;
    }
  }

  const rtoPct = pct(d.rto.risk);
  const churnPct = pct(d.churn.risk);
  const showRto = d.rto.source != null || full;
  const showChurn = d.churn.source != null || full;

  // Stat cards: only what this viewer was sent.
  const stats = h
    ? [
        { label: "Orders", value: formatNumber(h.orders), hint: `${formatNumber(h.delivered)} delivered`, tone: "brand" },
        { label: "RTO / Cancelled", value: `${formatNumber(h.rto)} / ${formatNumber(h.cancelled)}`, tone: h.rto ? "danger" : "neutral" },
        h.revenue != null && { label: "Total Spend", value: formatINR(h.revenue), tone: "brand" },
        { label: "First Order", value: formatDate(h.firstOrderAt), tone: "neutral" },
        { label: "Last Order", value: formatDate(h.lastOrderAt), hint: h.recencyDays == null ? undefined : `${formatNumber(h.recencyDays)} days ago`, tone: "neutral" },
        h.engagement != null && { label: "Engagement", value: `${formatNumber(h.engagement)} / 100`, hint: h.rfm ? `RFM ${h.rfm.r ?? "–"}·${h.rfm.f ?? "–"}·${h.rfm.m ?? "–"}` : undefined, tone: "info" },
      ].filter(Boolean)
    : [];

  const tabs = [
    (showSales || showOps) && {
      key: "todo",
      label: "To Do",
      count: (showSales ? work.actions.sales.length : 0) + (showOps ? work.actions.operations.length : 0),
      content: (
        <div className="grid gap-4 lg:grid-cols-2">
          {showSales && <ActionChecklist title="Sales: what to do" items={work.actions.sales} />}
          {showOps && <ActionChecklist title="Operations: what to do" items={work.actions.operations} tone="ops" />}
        </div>
      ),
    },
    showSales && { key: "sales", label: "Buying & Suggestions", content: <SalesPanel sales={work.sales} mobile={work.contact?.mobile} /> },
    showOps && { key: "ops", label: "Delivery & Open Orders", count: work.operations.openOrders.length, content: <OperationsPanel ops={work.operations} exportable={page.exportable} customerId={d.customer.id} /> },
    work?.recentOrders && { key: "orders", label: "Order History", count: work.recentOrders.length, content: <OrderHistoryPanel orders={work.recentOrders} exportable={page.exportable} customerId={d.customer.id} /> },
    (full || showOps) && { key: "risk", label: "Order RTO Risk", count: d.orders.length, content: <OrderRiskPanel orders={d.orders} exportable={page.exportable} customerId={d.customer.id} /> },
    full && s.parts?.length > 0 && { key: "score", label: "Score Breakdown", content: <ScorePanel s={s} /> },
    full && {
      key: "c360",
      label: "Customer 360",
      content: c360?.eligible ? (
        <Customer360View data={c360} />
      ) : (
        <Notice tone="info">
          {c360 && !c360.eligible ? c360.reason || "No full customer analysis is available for this customer." : "The full Customer 360 is for admins with access to customers, orders or CRM."}{" "}
          <Link href={`/admin/crm/customer-360/${encodeURIComponent(d.customer.id)}`} className="font-medium underline">
            Open Customer 360
          </Link>
        </Notice>
      ),
    },
  ].filter(Boolean);

  return (
    <>
      {page.header(null)}
      {back}

      <Hero d={d} contact={work?.contact} />

      {/* The meters: the score for everyone; RTO and churn to those the API sent them to. */}
      <div className={`mt-4 grid gap-4 sm:grid-cols-2 ${showRto && showChurn ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
        <GaugeCard
          title="the Customer Score"
          gauge={<Gauge label="Customer Score" value={s.score} min={s.min} max={s.max} zones={SCORE_ZONES} caption={s.band ? undefined : "Not enough data yet"} captionClassName="text-ink-muted" size={240} />}
          badge={s.band && <Badge tone={BAND_TONE[s.band.key] ?? "neutral"}>{s.band.label}</Badge>}
          reasons={["40% delivery reliability (low RTO risk)", "35% likely to order again (low churn risk)", "25% engagement (orders and website activity)"]}
        />
        {showRto && (
          <GaugeCard
            title="this RTO risk"
            gauge={<Gauge label="RTO Risk" value={rtoPct} min={0} max={100} zones={RISK_ZONES} display={rtoPct == null ? null : `${rtoPct}%`} caption={d.rto.source ? SOURCE[d.rto.source] : "No delivered or returned orders yet"} captionClassName="text-ink-muted" />}
            badge={d.rto.band && <Badge tone={RISK_TONE[d.rto.band]}>{RISK_LABEL[d.rto.band]} RTO risk (latest order)</Badge>}
            reasons={d.rto.reasons}
            empty={d.rto.source === "history" ? "Based on how many of their past orders were returned." : "No recent order scored."}
          />
        )}
        {showChurn && (
          <GaugeCard
            title="this churn risk"
            gauge={<Gauge label="Churn Risk" value={churnPct} min={0} max={100} zones={RISK_ZONES} display={churnPct == null ? null : `${churnPct}%`} caption={d.churn.source ? SOURCE[d.churn.source] : "Not enough history"} captionClassName="text-ink-muted" />}
            badge={d.churn.band && <Badge tone={RISK_TONE[d.churn.band]}>{RISK_LABEL[d.churn.band]} churn risk</Badge>}
            reasons={d.churn.reasons}
            empty={d.churn.source === "estimated" ? "Estimated from their segment (the churn model scores repeat customers only)." : "—"}
          />
        )}
      </div>

      {stats.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {stats.map((x) => (
            <StatCard key={x.label} label={x.label} value={x.value} hint={x.hint} tone={x.tone} />
          ))}
        </div>
      )}

      <ProfileTabs tabs={tabs} />
    </>
  );
}
