import Link from "next/link";
import { AlertTriangle, Brain, Search, ShieldAlert, ShieldCheck, UserMinus, UserRound } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { formatDateTime, formatINR, formatNumber } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Notice, StatCard, StatGrid } from "@/components/ui/page";
import { Card, CardHeader } from "@/components/ui/card";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AnalyticsLoadState, Tip, analyticsPage } from "@/components/admin/analytics/analytics-parts";

export const metadata = { title: "AI Predictions" };

const BAND_LABEL = { high: "High", medium: "Medium", low: "Low" };
const BAND_TONE = { high: "danger", medium: "warning", low: "success" };
const OUTCOME = { open: ["In progress", "info"], delivered: ["Delivered", "success"], rto: ["RTO", "danger"], cancelled: ["Cancelled", "neutral"] };
const PAYMENT = { cod: "COD", partial: "Part-paid", prepaid: "Prepaid", online: "Prepaid" };
const pct = (v) => (v == null ? "—" : `${Math.round(v * 100)}%`);
// A prediction is never certain: shown between 1% and 99%.
const chance = (v) => (v == null ? "—" : `${Math.min(99, Math.max(1, Math.round(v * 100)))}%`);
/** A customer in either list opens their AI profile (score, RTO and churn risk, type, all their data). */
const profileHref = (id) => `/admin/analytics/predictions/customer/${encodeURIComponent(id)}`;

/** "Trained 30 Nov, 2:30 am · tested on 695 orders · accuracy (AUC) 0.65" and a warning when stale or failed. */
function ModelCard({ run, unit, children }) {
  const good = run?.lastGood;
  const last = run?.lastRun;
  // Worked out by the API (more than 2 days since the last successful run).
  const stale = Boolean(good?.stale);
  return (
    <Card className="mb-4">
      <CardHeader
        title={good && good.trainRows == null ? "About this list" : "How reliable is this?"}
        description={
          good
            ? good.trainRows == null
              ? // The Sales / Operations teams are not sent the training details: only when the model last ran.
                `Updated ${formatDateTime(good.finishedAt)} · refreshed every hour`
              : `Model ${good.version} · trained ${formatDateTime(good.finishedAt)} on ${formatNumber(good.trainRows)} ${unit} · tested on the newest ${formatNumber(good.testRows)}`
            : "The model has not been trained yet."
        }
      />
      <div className="space-y-2 px-4 py-3 text-sm text-ink-soft">
        {children}
        {run?.lastScoredAt && (
          <p className="text-xs text-ink-muted">
            Scores last refreshed {formatDateTime(run.lastScoredAt)}. The model is retrained every night; scores are refreshed every hour, every day (new orders and today&rsquo;s
            re-orders included).
          </p>
        )}
        {last && last.status === "failed" && (
          <Notice tone="danger" title="The last training run failed">
            {last.message} The list below is from the last successful run.
          </Notice>
        )}
        {stale && (
          <Notice tone="warning" title="Predictions are more than 2 days old">
            The nightly job has not run since {formatDateTime(good.finishedAt)}. Run it with <code>python ml/run_nightly.py</code> or turn on ML_NIGHTLY_ENABLED.
          </Notice>
        )}
      </div>
    </Card>
  );
}

/** AI Predictions: RTO risk of recent orders and churn risk of repeat customers, from the nightly ML job (Phase 5). */
export default async function PredictionsPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const page = await analyticsPage({
    screen: "predictions",
    title: "AI Predictions",
    description: "Machine-learning predictions, refreshed every night: which orders are likely to come back (RTO) and which repeat customers are likely to stop buying.",
    searchParams: sp,
    range: false,
  });
  if (page.denied) return page.denied;

  // Both lists for full access and for the Sales / Operations teams (the API leaves out what a team should not see).
  const full = page.access.full;
  const asked = sp.model === "churn" ? "churn" : "rto";
  const band = ["high", "medium", "low"].includes(sp.band) ? sp.band : undefined;
  const openAsked = asked === "rto" && sp.open === "1";
  const activeAsked = asked === "churn" && sp.active !== "0";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const pageNo = Math.max(1, Number(sp.page) || 1);
  const result = await loadAnalytics(page.user, "predictions", { model: asked, band, open: openAsked ? 1 : undefined, active: asked === "churn" ? (activeAsked ? 1 : 0) : undefined, q: q || undefined, page: pageNo });
  const blocked = AnalyticsLoadState({ result, what: "predictions" });
  if (blocked)
    return (
      <>
        {page.header(null)}
        {blocked}
      </>
    );

  const d = result.data;
  // Draw the list the API actually sent, and offer only the lists it allows: an API that gives this admin fewer lists
  // (e.g. one not yet updated) answers with its own list instead of the one asked for.
  const model = d.model === "churn" || d.model === "rto" ? d.model : asked;
  const models = Array.isArray(d.access?.models) && d.access.models.length ? d.access.models : ["rto", "churn"];
  const open = model === "rto" && openAsked;
  const active = model === "churn" && (model === asked ? activeAsked : true);
  const run = d.runs?.[model];
  const m = run?.lastGood?.metrics;
  const link = (changes) => {
    const params = new URLSearchParams({ model, ...(band ? { band } : {}), ...(open ? { open: "1" } : {}), ...(model === "churn" && !active ? { active: "0" } : {}), ...(q ? { q } : {}), ...changes });
    for (const [k, v] of [...params]) if (v === "" || v == null || (k === "page" && v === "1")) params.delete(k);
    return `/admin/analytics/predictions?${params}`;
  };
  const pages = Math.max(1, Math.ceil((d.total ?? 0) / (d.pageSize || 50)));

  return (
    <>
      {page.header(null)}

      <div className="ba-btn-row mb-4 flex flex-wrap gap-2" role="group" aria-label="Prediction">
        {models.includes("rto") && (
          <ButtonLink href="/admin/analytics/predictions?model=rto" variant={model === "rto" ? "primary" : "outline"} size="md" aria-pressed={model === "rto"}>
            <ShieldAlert className="size-4" aria-hidden />
            RTO Risk (Orders)
          </ButtonLink>
        )}
        {models.includes("churn") && (
          <ButtonLink href="/admin/analytics/predictions?model=churn" variant={model === "churn" ? "primary" : "outline"} size="md" aria-pressed={model === "churn"}>
            <UserMinus className="size-4" aria-hidden />
            Repeat Customer Drop-off Risk
          </ButtonLink>
        )}
      </div>

      {!run?.lastGood && (
        <Notice tone="info" title="No predictions yet">
          The nightly ML job has not run yet. Run <code>python ml/run_nightly.py</code> in the API folder (see ml/README.md), or turn on ML_NIGHTLY_ENABLED.
        </Notice>
      )}

      {run?.lastGood && model === "rto" && (
        <>
          <ModelCard run={run} unit="delivered / RTO orders">
            {full ? (
              <p>
                On the newest test orders, orders marked <Badge tone="danger">High</Badge> actually came back (RTO) <b>{pct(m?.bands?.high?.actual_rto_rate)}</b> of the time,{" "}
                <Badge tone="warning">Medium</Badge> <b>{pct(m?.bands?.medium?.actual_rto_rate)}</b> and <Badge tone="success">Low</Badge> <b>{pct(m?.bands?.low?.actual_rto_rate)}</b> (all orders:{" "}
                {pct(m?.test_rto_rate)}). Accuracy (AUC) {m?.auc ?? "—"}, against {m?.auc_cod_only_baseline ?? "—"} for &ldquo;COD or not&rdquo; alone.
              </p>
            ) : (
              <p>
                The AI&rsquo;s chance that an order comes back undelivered (RTO). Call <Badge tone="danger">High</Badge> risk orders before dispatch, confirm the address, and offer prepaid or a small advance on COD.
              </p>
            )}
          </ModelCard>
          <StatGrid className="xl:grid-cols-3">
            {["high", "medium", "low"].map((b) => (
              <StatCard
                key={b}
                label={`${BAND_LABEL[b]} RTO Risk`}
                value={formatNumber(d.bands[b].orders)}
                icon={b === "low" ? ShieldCheck : ShieldAlert}
                tone={b === "high" ? "danger" : b === "medium" ? "warning" : "brand"}
                hint={`${formatNumber(d.bands[b].openOrders)} in progress · ${formatINR(d.bands[b].openValue)}`}
                href={link({ band: band === b ? "" : b, page: "1" })}
                className={band === b ? "border-brand-600 ring-1 ring-brand-600" : undefined}
              />
            ))}
          </StatGrid>
        </>
      )}

      {run?.lastGood && model === "churn" && (
        <>
          <ModelCard run={run} unit="customer snapshots">
            {full ? (
              <p>
                Chance a repeat customer places <b>no order in the next {m?.horizon_days ?? 180} days</b> (one crop season). On the newest test, customers marked{" "}
                <Badge tone="danger">High</Badge> actually stopped <b>{pct(m?.bands?.high?.actual_churn_rate)}</b> of the time, <Badge tone="warning">Medium</Badge>{" "}
                <b>{pct(m?.bands?.medium?.actual_churn_rate)}</b> and <Badge tone="success">Low</Badge> <b>{pct(m?.bands?.low?.actual_churn_rate)}</b>. Accuracy (AUC) {m?.auc ?? "—"}. One-time buyers are
                not scored: see Customer Segments.
              </p>
            ) : (
              <p>
                The AI&rsquo;s chance that a repeat customer places <b>no order in the next 180 days</b> (one crop season). Reach <Badge tone="danger">High</Badge> risk customers first with a re-order reminder or an offer.
              </p>
            )}
          </ModelCard>
          <StatGrid className="xl:grid-cols-3">
            {["high", "medium", "low"].map((b) => (
              <StatCard
                key={b}
                label={`${BAND_LABEL[b]} Drop-off Risk`}
                value={formatNumber(d.bands[b].customers)}
                icon={b === "low" ? UserRound : UserMinus}
                tone={b === "high" ? "danger" : b === "medium" ? "warning" : "brand"}
                hint={`${formatINR(d.bands[b].revenue)} lifetime spend${active ? " · still active" : ""}`}
                href={link({ band: band === b ? "" : b, page: "1" })}
                className={band === b ? "border-brand-600 ring-1 ring-brand-600" : undefined}
              />
            ))}
          </StatGrid>
        </>
      )}

      {run?.lastGood && (
        <Card className="mt-4">
          <form method="get" action="/admin/analytics/predictions" className="ba-btn-row flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
            <input type="hidden" name="model" value={model} />
            {band && <input type="hidden" name="band" value={band} />}
            {open && <input type="hidden" name="open" value="1" />}
            {model === "churn" && !active && <input type="hidden" name="active" value="0" />}
            <label className="flex min-w-56 flex-1 flex-col gap-1 text-xs font-medium text-ink-soft">
              {model === "rto" ? "Search order or customer" : "Search customer"}
              <input
                name="q"
                defaultValue={q}
                placeholder={model === "rto" ? "Order ID, customer name or customer ID" : "Customer name or customer ID"}
                className="h-9 rounded-md border border-line-strong bg-surface px-3 text-sm text-ink outline-none focus:border-brand-600"
              />
            </label>
            <Button type="submit" size="md" variant="primary">
              <Search className="size-4" aria-hidden />
              Search
            </Button>
            {model === "rto" ? (
              <ButtonLink href={link({ open: open ? "" : "1", page: "1" })} size="md" variant={open ? "primary" : "outline"} aria-pressed={open}>
                In-progress orders only
              </ButtonLink>
            ) : (
              <ButtonLink href={link({ active: active ? "0" : "", page: "1" })} size="md" variant={active ? "primary" : "outline"} aria-pressed={active}>
                Ordered in last {d.activeDays ?? 180} days
              </ButtonLink>
            )}
            {(q || band) && (
              <ButtonLink href={link({ q: "", band: "", page: "1" })} size="md" variant="ghost">
                Clear
              </ButtonLink>
            )}
            <span className="ba-row-full ml-auto self-center text-xs text-ink-muted">
              {formatNumber(d.total)} {model === "rto" ? "orders" : "customers"} · highest risk first
            </span>
          </form>

          {model === "rto" ? (
            <MiniTable selectable remember={false} columnsButton
              columns={[
                {
                  key: "orderId",
                  label: "Order ID",
                  render: (r) => (
                    <Link href={`/admin/orders/${encodeURIComponent(r.orderId)}`} className="font-medium text-brand-700 hover:underline">
                      {r.orderId}
                    </Link>
                  ),
                  exportValue: (r) => r.orderId,
                },
                { key: "risk", label: "RTO Risk", render: (r) => <Badge tone={BAND_TONE[r.band]}>{`${chance(r.risk)} · ${BAND_LABEL[r.band]}`}</Badge>, exportValue: (r) => r.risk },
                { key: "reasons", label: "Main Reasons", wrap: true, render: (r) => r.reasons.join(" · ") || "—", exportValue: (r) => r.reasons.join("; ") },
                { key: "outcome", label: "Status", render: (r) => <Badge tone={OUTCOME[r.outcome]?.[1] ?? "neutral"}>{OUTCOME[r.outcome]?.[0] ?? r.outcome}</Badge>, exportValue: (r) => OUTCOME[r.outcome]?.[0] ?? r.outcome },
                {
                  key: "customer",
                  label: "Customer",
                  render: (r) =>
                    r.customerId ? (
                      <Link href={profileHref(r.customerId)} className="text-brand-700 hover:underline" title="Open this customer's AI profile">
                        {r.customerName || r.customerId}
                      </Link>
                    ) : (
                      "—"
                    ),
                  exportValue: (r) => r.customerName || r.customerId || "",
                },
                { key: "payment", label: "Payment", render: (r) => PAYMENT[r.paymentMode] ?? r.paymentMode ?? "—" },
                { key: "value", label: "Order Value", render: (r) => formatINR(r.orderValue), exportValue: (r) => r.orderValue },
                { key: "location", label: "Location", render: (r) => [r.district, r.state].filter(Boolean).join(", ") || "—" },
                { key: "placedAt", label: "Placed On", render: (r) => formatDateTime(r.placedAt), exportValue: (r) => r.placedAt },
              ]}
              rows={d.rows.map((r) => ({ id: r.orderId, ...r }))}
              empty={open ? "No in-progress orders in this group." : "No orders in this group."}
              exportName={page.exportable ? "rto-risk" : undefined}
            />
          ) : (
            <MiniTable selectable remember={false} columnsButton
              columns={[
                {
                  key: "customer",
                  label: "Customer",
                  render: (r) => (
                    <Link href={profileHref(r.customerId)} className="font-medium text-brand-700 hover:underline" title="Open this customer's AI profile">
                      {r.customerName || r.customerId}
                    </Link>
                  ),
                  exportValue: (r) => r.customerName || r.customerId,
                },
                { key: "probability", label: "Drop-off Risk", render: (r) => <Badge tone={BAND_TONE[r.band]}>{`${chance(r.probability)} · ${BAND_LABEL[r.band]}`}</Badge>, exportValue: (r) => r.probability },
                { key: "reasons", label: "Main Reasons", wrap: true, render: (r) => r.reasons.join(" · ") || "—", exportValue: (r) => r.reasons.join("; ") },
                { key: "orders", label: "Orders", render: (r) => formatNumber(r.orders) },
                // Total spend: not sent to the Operations team (the API leaves it out).
                ...(d.rows.some((r) => r.revenue != null) ? [{ key: "revenue", label: "Total Spend", render: (r) => formatINR(r.revenue), exportValue: (r) => r.revenue }] : []),
                { key: "lastOrderAt", label: "Last Order", render: (r) => formatDateTime(r.lastOrderAt), exportValue: (r) => r.lastOrderAt },
                { key: "recencyDays", label: "Days Since Last Order", render: (r) => (r.recencyDays == null ? "—" : formatNumber(r.recencyDays)) },
                { key: "customerId", label: "Customer ID", render: (r) => <span className="font-mono text-xs">{r.customerId}</span>, exportValue: (r) => r.customerId },
              ]}
              rows={d.rows.map((r) => ({ id: r.customerId, ...r }))}
              empty="No customers in this group."
              exportName={page.exportable ? "repeat-customer-drop-off-risk" : undefined}
            />
          )}

          {pages > 1 && (
            <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2 text-sm">
              <span className="text-ink-muted">
                Page {pageNo} of {pages}
              </span>
              <span className="flex gap-1">
                <ButtonLink href={link({ page: String(pageNo - 1) })} size="xs" variant="outline" aria-disabled={pageNo <= 1} className={pageNo <= 1 ? "pointer-events-none opacity-50" : ""}>
                  Previous
                </ButtonLink>
                <ButtonLink href={link({ page: String(pageNo + 1) })} size="xs" variant="outline" aria-disabled={pageNo >= pages} className={pageNo >= pages ? "pointer-events-none opacity-50" : ""}>
                  Next
                </ButtonLink>
              </span>
            </div>
          )}

          <Tip>
            {model === "rto" ? (
              <>
                Before dispatching a <b>High</b> risk COD order, confirm it on a call, ask for a part payment, or check the address and pincode. The reasons show why each order
                was flagged; a prediction is a guide, not a certainty.
              </>
            ) : (
              <>
                Call or message <b>High</b> risk customers before their next sowing season: a reminder of what they bought, a crop-specific offer, or a check on their last
                order (especially after an RTO). Click a name to see their full journey.
              </>
            )}
          </Tip>
        </Card>
      )}

      <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-muted">
        <Brain className="size-3.5" aria-hidden />
        Trained every night on past orders by the Python ML job (Phase 5). Predictions never change orders or customers by themselves.
        <AlertTriangle className="ml-2 size-3.5 text-warning-ink" aria-hidden /> Use them to prioritise checks and follow-ups.
      </p>
    </>
  );
}
