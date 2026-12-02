import Link from "next/link";
import { ArrowLeft, Route, UserRound } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { getCustomer360 } from "@/lib/services/admin/parity/crm";
import { can } from "@/lib/auth/permissions";
import { formatDate, formatDateTime, formatINR, formatNumber } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Notice, StatCard, StatGrid } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Gauge, RISK_ZONES, SCORE_ZONES } from "@/components/charts/gauge";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { Customer360View } from "@/components/admin/crm/customer-360";
import { AnalyticsLoadState, analyticsPage } from "@/components/admin/analytics/analytics-parts";

export const metadata = { title: "Customer AI Profile" };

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
  const page = await analyticsPage({ screen: "predictions", title: "Customer AI Profile", description: "AI score, RTO and churn risk, and everything about this customer.", searchParams: sp, range: false });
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

  return (
    <>
      {page.header(null)}
      {back}

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-ink">{d.customer.name || "Customer"}</h2>
          <p className="font-mono text-xs break-all text-ink-muted">Customer ID {d.customer.id}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone={TYPE_TONE[d.type.key] ?? "neutral"}>{d.type.label}</Badge>
            {d.segment && <Badge tone="neutral">Segment: {d.segment.label}</Badge>}
            {d.rto.flagged && <Badge tone="danger">Frequent RTO</Badge>}
          </div>
        </div>
        <div className="ba-btn-row flex flex-wrap gap-2">
          <ButtonLink href={`/admin/analytics/visitors/${encodeURIComponent(d.customer.id)}`} variant="outline" size="sm">
            <Route className="size-4" aria-hidden />
            Visitor Journey
          </ButtonLink>
          {d.customer.appUserId && (
            <ButtonLink href={`/admin/customers/${d.customer.appUserId}`} variant="outline" size="sm">
              <UserRound className="size-4" aria-hidden />
              Customer Details
            </ButtonLink>
          )}
        </div>
      </div>

      <Card>
        <CardHeader title="AI Scores" description="Customer Score 300–900 (higher is better), and the AI’s chance of RTO and of no order in the next 180 days (lower is better)." />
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
                  <Badge tone={BAND_TONE[s.band.key] ?? "neutral"}>{s.band.label}</Badge>
                </div>
              )}
            </div>
            <div>
              <Gauge label="RTO Risk" value={rtoPct} min={0} max={100} zones={RISK_ZONES} display={rtoPct == null ? null : `${rtoPct}%`} caption={d.rto.source ? SOURCE[d.rto.source] : "No delivered or returned orders yet"} captionClassName="text-ink-muted" />
              {d.rto.band && (
                <div className="mt-1 flex justify-center">
                  <Badge tone={RISK_TONE[d.rto.band]}>{RISK_LABEL[d.rto.band]} RTO risk (latest order)</Badge>
                </div>
              )}
            </div>
            <div>
              <Gauge label="Churn Risk" value={churnPct} min={0} max={100} zones={RISK_ZONES} display={churnPct == null ? null : `${churnPct}%`} caption={d.churn.source ? SOURCE[d.churn.source] : "Not enough history"} captionClassName="text-ink-muted" />
              {d.churn.band && (
                <div className="mt-1 flex justify-center">
                  <Badge tone={RISK_TONE[d.churn.band]}>{RISK_LABEL[d.churn.band]} churn risk</Badge>
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 grid gap-4 border-t border-line pt-4 md:grid-cols-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink">How the Customer Score is made</p>
              <ul className="mt-1 space-y-1 text-xs text-ink-soft">
                {s.parts.map((p) => (
                  <li key={p.key} className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0">{p.label}</span>
                    <span className="shrink-0 tabular text-ink">{p.value == null ? "no data" : `${Math.round(p.value * 100)}% × ${Math.round(p.weight * 100)}% = ${p.points} pts`}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[11px] text-ink-muted">Score = 300 + points. Bands: 750+ Excellent · 650–749 Good · 550–649 Fair · below 550 Poor.</p>
            </div>
            <Reasons title="Why this RTO risk" items={d.rto.reasons} empty={d.rto.source === "history" ? "Based on how many of their past orders were returned." : "No recent order scored."} />
            <Reasons title="Why this churn risk" items={d.churn.reasons} empty={d.churn.source === "estimated" ? "Estimated from their segment (the churn model scores repeat customers only)." : "—"} />
          </div>
        </CardBody>
      </Card>

      {h && (
        <StatGrid className="mt-4 xl:grid-cols-6">
          <StatCard label="Orders" value={formatNumber(h.orders)} hint={`${formatNumber(h.delivered)} delivered`} tone="brand" />
          <StatCard label="RTO / Cancelled" value={`${formatNumber(h.rto)} / ${formatNumber(h.cancelled)}`} tone={h.rto ? "danger" : "neutral"} />
          <StatCard label="Total Spend" value={formatINR(h.revenue)} tone="brand" />
          <StatCard label="First Order" value={formatDate(h.firstOrderAt)} tone="neutral" />
          <StatCard label="Last Order" value={formatDate(h.lastOrderAt)} hint={h.recencyDays == null ? undefined : `${formatNumber(h.recencyDays)} days ago`} tone="neutral" />
          <StatCard label="Engagement" value={`${formatNumber(h.engagement)} / 100`} hint={`RFM ${h.rfm.r ?? "–"}·${h.rfm.f ?? "–"}·${h.rfm.m ?? "–"}`} tone="info" />
        </StatGrid>
      )}

      <Card className="mt-4">
        <CardHeader title="Recent Orders: RTO Risk" description="The AI’s RTO risk for each of their recent orders, and what happened." />
        <MiniTable selectable remember={false} columnsButton
          columns={[
            { key: "orderId", label: "Order", render: (r) => <Link href={`/admin/orders/${encodeURIComponent(r.orderId)}`} className="font-medium text-brand-700 hover:underline">{r.orderId}</Link>, exportValue: (r) => r.orderId },
            { key: "placedAt", label: "Placed On", render: (r) => formatDateTime(r.placedAt), exportValue: (r) => r.placedAt },
            { key: "value", label: "Order Value", render: (r) => formatINR(r.value), exportValue: (r) => r.value },
            { key: "payment", label: "Payment", render: (r) => PAYMENT[r.paymentMode] ?? r.paymentMode ?? "—" },
            { key: "risk", label: "RTO Risk", render: (r) => <Badge tone={RISK_TONE[r.band] ?? "neutral"}>{pct(r.risk)}% · {RISK_LABEL[r.band] ?? r.band}</Badge>, exportValue: (r) => pct(r.risk) },
            { key: "outcome", label: "Status", render: (r) => <Badge tone={OUTCOME[r.outcome]?.[1] ?? "neutral"}>{OUTCOME[r.outcome]?.[0] ?? r.outcome}</Badge>, exportValue: (r) => OUTCOME[r.outcome]?.[0] ?? r.outcome },
            { key: "reasons", label: "Reasons", wrap: true, render: (r) => <span className="text-xs text-ink-soft">{r.reasons.join(" · ") || "—"}</span>, exportValue: (r) => r.reasons.join("; ") },
          ]}
          rows={d.orders.map((o) => ({ id: o.orderId, ...o }))}
          empty="No recent orders scored by the AI (it scores orders of the last 90 days)."
          exportName={page.exportable ? `customer-${d.customer.id}-rto-risk` : undefined}
        />
      </Card>

      <div className="mt-6">
        <h2 className="mb-3 text-base font-semibold text-ink">All Customer Data</h2>
        {c360?.eligible ? (
          <Customer360View data={c360} />
        ) : (
          <Notice tone="info">
            {c360 && !c360.eligible
              ? c360.reason || "No full customer analysis is available for this customer."
              : "The full order history, products and returns are on the Customer 360 page, for admins with access to customers, orders or CRM."}
            {d.customer.id && (
              <>
                {" "}
                <Link href={`/admin/crm/customer-360/${encodeURIComponent(d.customer.id)}`} className="font-medium underline">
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
