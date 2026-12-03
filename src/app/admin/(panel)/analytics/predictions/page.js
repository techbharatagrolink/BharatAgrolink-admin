import Link from "next/link";
import { AlertTriangle, Brain, ChevronLeft, ChevronRight, Info, Search, ShieldAlert, ShieldCheck, UserMinus, UserRound, X } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { formatDateTime, formatINR, formatNumber } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AnalyticsLoadState, Tip, analyticsPage } from "@/components/admin/analytics/analytics-parts";
import { cn } from "@/lib/utils";

export const metadata = { title: "AI Predictions" };

const BANDS = ["high", "medium", "low"];
const BAND_LABEL = { high: "High", medium: "Medium", low: "Low" };
const BAND_TONE = { high: "danger", medium: "warning", low: "success" };
/** Colours of the bands in the overview bar, the band cards and the risk bars. */
const BAND_BAR = { high: "bg-danger", medium: "bg-warning-ink", low: "bg-success-ink" };
const BAND_SOFT = { high: "border-danger-ink/25 bg-danger-bg", medium: "border-warning-ink/25 bg-warning-bg", low: "border-success-ink/25 bg-success-bg" };
const BAND_TEXT = { high: "text-danger-ink", medium: "text-warning-ink", low: "text-success-ink" };
const OUTCOME = { open: ["In progress", "info"], delivered: ["Delivered", "success"], rto: ["RTO", "danger"], cancelled: ["Cancelled", "neutral"] };
const PAYMENT = { cod: "COD", partial: "Part-paid", prepaid: "Prepaid", online: "Prepaid" };
const pct = (v) => (v == null ? "—" : `${Math.round(v * 100)}%`);
// A prediction is never certain: shown between 1% and 99%.
const chanceNum = (v) => (v == null ? null : Math.min(99, Math.max(1, Math.round(v * 100))));
/** A customer in either list opens their AI profile (score, RTO and drop-off risk, type, all their data). */
const profileHref = (id) => `/admin/analytics/predictions/customer/${encodeURIComponent(id)}`;

const LISTS = {
  rto: { title: "RTO Risk", sub: "Orders", icon: ShieldAlert, about: "Which orders are likely to come back undelivered." },
  churn: { title: "Repeat Customer Drop-off Risk", sub: "Customers", icon: UserMinus, about: "Which repeat customers are likely to stop buying." },
};

/** The risk as "62%" with a short bar in the band's colour. */
function RiskCell({ value, band }) {
  const n = chanceNum(value);
  return (
    <span className="flex min-w-24 items-center gap-2">
      <span className={cn("w-9 text-right text-sm font-semibold tabular", BAND_TEXT[band])}>{n == null ? "—" : `${n}%`}</span>
      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-neutral-bg" aria-hidden>
        <span className={cn("block h-full rounded-full", BAND_BAR[band])} style={{ width: `${n ?? 0}%` }} />
      </span>
    </span>
  );
}

/** The first two reasons as chips, the rest as "+N" (all of them on hover). */
function Reasons({ items }) {
  if (!items?.length) return <span className="text-ink-muted">—</span>;
  const shown = items.slice(0, 2);
  return (
    <span className="flex flex-wrap gap-1" title={items.join(" · ")}>
      {shown.map((r) => (
        <span key={r} className="rounded-md bg-surface-muted px-1.5 py-0.5 text-xs text-ink-soft">
          {r}
        </span>
      ))}
      {items.length > shown.length && <span className="rounded-md px-1 py-0.5 text-xs font-medium text-ink-muted">+{items.length - shown.length}</span>}
    </span>
  );
}

/** Model run details folded away, with the warnings always visible. */
function AboutList({ run, unit, children }) {
  const good = run?.lastGood;
  const last = run?.lastRun;
  const teamView = good && good.trainRows == null;
  return (
    <div className="space-y-2">
      {last && last.status === "failed" && (
        <Notice tone="danger" title="The last training run failed">
          {last.message} The list below is from the last successful run.
        </Notice>
      )}
      {good?.stale && (
        <Notice tone="warning" title="Predictions are more than 2 days old">
          The nightly job has not run since {formatDateTime(good.finishedAt)}. Run it with <code>python ml/run_nightly.py</code> or turn on ML_NIGHTLY_ENABLED.
        </Notice>
      )}
      <details className="group rounded-xl border border-line bg-surface">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-2.5 text-sm select-none">
          <span className="flex min-w-0 items-center gap-2 font-medium text-ink">
            <Info className="size-4 shrink-0 text-ink-muted" aria-hidden />
            {teamView ? "About this list" : "How reliable is this?"}
          </span>
          <span className="truncate text-xs text-ink-muted">
            {run?.lastScoredAt ? `Updated ${formatDateTime(run.lastScoredAt)}` : good ? `Updated ${formatDateTime(good.finishedAt)}` : ""}
            <ChevronRight className="ml-1 inline size-3.5 transition-transform group-open:rotate-90" aria-hidden />
          </span>
        </summary>
        <div className="space-y-2 border-t border-line px-4 py-3 text-sm text-ink-soft">
          {children}
          <p className="text-xs text-ink-muted">
            {teamView ? "" : `Model ${good.version} · trained ${formatDateTime(good.finishedAt)} on ${formatNumber(good.trainRows)} ${unit} · tested on the newest ${formatNumber(good.testRows)}. `}
            The model is retrained every night; scores are refreshed every hour, every day.
          </p>
        </div>
      </details>
    </div>
  );
}

/** AI Predictions: RTO risk of recent orders and drop-off risk of repeat customers, from the nightly ML job (Phase 5). */
export default async function PredictionsPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const page = await analyticsPage({
    screen: "predictions",
    title: "AI Predictions",
    description: "Which orders are likely to come back (RTO) and which repeat customers are likely to stop buying. Refreshed every hour.",
    searchParams: sp,
    range: false,
  });
  if (page.denied) return page.denied;

  // Both lists for full access and for the Sales / Operations teams (the API leaves out what a team should not see).
  const full = page.access.full;
  const asked = sp.model === "churn" ? "churn" : "rto";
  const band = BANDS.includes(sp.band) ? sp.band : undefined;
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
  const pageSize = d.pageSize || 50;
  const pages = Math.max(1, Math.ceil((d.total ?? 0) / pageSize));
  const from = d.total ? (pageNo - 1) * pageSize + 1 : 0;
  const to = Math.min(d.total ?? 0, pageNo * pageSize);

  // Band counts for the overview bar and cards (orders for RTO, customers for drop-off).
  const countOf = (b) => Number(model === "rto" ? d.bands?.[b]?.orders : d.bands?.[b]?.customers) || 0;
  const totalScored = BANDS.reduce((s, b) => s + countOf(b), 0);
  const share = (b) => (totalScored ? Math.round((countOf(b) / totalScored) * 100) : 0);
  const unitWord = model === "rto" ? "orders" : "customers";

  return (
    <>
      {page.header(null)}

      {/* The two lists as large switch cards. */}
      <div className="mb-4 grid gap-3 sm:grid-cols-2" role="tablist" aria-label="Prediction list">
        {["rto", "churn"]
          .filter((k) => models.includes(k))
          .map((k) => {
            const L = LISTS[k];
            const on = model === k;
            return (
              <Link
                key={k}
                href={`/admin/analytics/predictions?model=${k}`}
                role="tab"
                aria-selected={on}
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-3 transition-all sm:p-4",
                  on ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-line bg-surface hover:-translate-y-0.5 hover:border-line-strong hover:shadow-sm",
                )}
              >
                <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", on ? "bg-brand-600 text-brand-fg" : "bg-surface-muted text-ink-soft")}>
                  <L.icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">{L.title}</span>
                  <span className="block text-xs text-ink-muted">
                    {L.sub} · {L.about}
                  </span>
                </span>
              </Link>
            );
          })}
      </div>

      {!run?.lastGood && (
        <Notice tone="info" title="No predictions yet">
          The nightly ML job has not run yet. Run <code>python ml/run_nightly.py</code> in the API folder (see ml/README.md), or turn on ML_NIGHTLY_ENABLED.
        </Notice>
      )}

      {run?.lastGood && (
        <>
          {/* Risk overview: one bar of the split and a card per band; both filter the list. */}
          <Card className="p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">Risk overview</h2>
              <span className="text-xs text-ink-muted">
                {formatNumber(totalScored)} {unitWord} scored{model === "churn" && active ? " · ordered in the last 180 days" : ""} · click a band to filter
              </span>
            </div>
            {totalScored > 0 && (
              <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-neutral-bg" role="group" aria-label="Share of each risk band">
                {BANDS.filter((b) => countOf(b) > 0).map((b) => (
                  <Link
                    key={b}
                    href={link({ band: band === b ? "" : b, page: "1" })}
                    title={`${BAND_LABEL[b]}: ${formatNumber(countOf(b))} (${share(b)}%)`}
                    aria-label={`${BAND_LABEL[b]} risk: ${formatNumber(countOf(b))} ${unitWord}`}
                    className={cn("h-full transition-opacity hover:opacity-80", BAND_BAR[b], band && band !== b && "opacity-30")}
                    style={{ width: `${Math.max(2, (countOf(b) / totalScored) * 100)}%` }}
                  />
                ))}
              </div>
            )}
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {BANDS.map((b) => {
                const on = band === b;
                const info = d.bands?.[b] ?? {};
                const hint =
                  model === "rto"
                    ? `${formatNumber(info.openOrders)} in progress · ${formatINR(info.openValue)}`
                    : info.revenue != null
                      ? `${formatINR(info.revenue)} lifetime spend`
                      : `${share(b)}% of scored customers`;
                const Icon = model === "rto" ? (b === "low" ? ShieldCheck : ShieldAlert) : b === "low" ? UserRound : UserMinus;
                return (
                  <Link
                    key={b}
                    href={link({ band: on ? "" : b, page: "1" })}
                    aria-pressed={on}
                    className={cn("flex items-center gap-3 rounded-xl border p-3 transition-all hover:shadow-sm", BAND_SOFT[b], on && "ring-2 ring-brand-600", band && !on && "opacity-60 hover:opacity-100")}
                  >
                    <Icon className={cn("size-5 shrink-0", BAND_TEXT[b])} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={cn("text-xs font-semibold uppercase tracking-wide", BAND_TEXT[b])}>{BAND_LABEL[b]} risk</span>
                        <span className="text-xs text-ink-muted tabular">{share(b)}%</span>
                      </span>
                      <span className="block text-xl font-bold text-ink tabular">{formatNumber(countOf(b))}</span>
                      <span className="block truncate text-[11px] text-ink-muted">{hint}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </Card>

          <div className="mt-3">
            <AboutList run={run} unit={model === "rto" ? "delivered / RTO orders" : "customer snapshots"}>
              {model === "rto" ? (
                full ? (
                  <p>
                    On the newest test orders, orders marked <Badge tone="danger">High</Badge> actually came back (RTO) <b>{pct(m?.bands?.high?.actual_rto_rate)}</b> of the time,{" "}
                    <Badge tone="warning">Medium</Badge> <b>{pct(m?.bands?.medium?.actual_rto_rate)}</b> and <Badge tone="success">Low</Badge> <b>{pct(m?.bands?.low?.actual_rto_rate)}</b> (all orders:{" "}
                    {pct(m?.test_rto_rate)}). Accuracy (AUC) {m?.auc ?? "—"}, against {m?.auc_cod_only_baseline ?? "—"} for &ldquo;COD or not&rdquo; alone.
                  </p>
                ) : (
                  <p>
                    The AI&rsquo;s chance that an order comes back undelivered (RTO). Call <Badge tone="danger">High</Badge> risk orders before dispatch, confirm the address, and offer prepaid or a small advance on COD.
                  </p>
                )
              ) : full ? (
                <p>
                  Chance a repeat customer places <b>no order in the next {m?.horizon_days ?? 180} days</b> (one crop season). On the newest test, customers marked{" "}
                  <Badge tone="danger">High</Badge> actually stopped <b>{pct(m?.bands?.high?.actual_churn_rate)}</b> of the time, <Badge tone="warning">Medium</Badge>{" "}
                  <b>{pct(m?.bands?.medium?.actual_churn_rate)}</b> and <Badge tone="success">Low</Badge> <b>{pct(m?.bands?.low?.actual_churn_rate)}</b>. Accuracy (AUC) {m?.auc ?? "—"}. One-time buyers are not
                  scored: see Customer Segments.
                </p>
              ) : (
                <p>
                  The AI&rsquo;s chance that a repeat customer places <b>no order in the next 180 days</b> (one crop season). Reach <Badge tone="danger">High</Badge> risk customers first with a re-order reminder or an offer.
                </p>
              )}
            </AboutList>
          </div>

          <Card className="mt-4">
            {/* Toolbar: search, the list's own toggle, and the active filters as removable chips. */}
            <form method="get" action="/admin/analytics/predictions" className="ba-btn-row flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
              <input type="hidden" name="model" value={model} />
              {band && <input type="hidden" name="band" value={band} />}
              {open && <input type="hidden" name="open" value="1" />}
              {model === "churn" && !active && <input type="hidden" name="active" value="0" />}
              <label className="relative flex min-w-56 flex-1 flex-col gap-1 text-xs font-medium text-ink-soft">
                {model === "rto" ? "Search order or customer" : "Search customer"}
                <span className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
                  <input
                    name="q"
                    defaultValue={q}
                    placeholder={model === "rto" ? "Order ID, customer name or customer ID" : "Customer name or customer ID"}
                    className="h-9 w-full rounded-md border border-line-strong bg-surface pr-3 pl-8 text-sm text-ink outline-none focus:border-brand-600"
                  />
                </span>
              </label>
              <Button type="submit" size="md" variant="primary">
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
            </form>

            <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2 text-xs">
              <span className="text-ink-muted">
                <b className="text-ink tabular">{formatNumber(d.total)}</b> {unitWord} · highest risk first
              </span>
              {band && (
                <Link href={link({ band: "", page: "1" })} className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium", BAND_SOFT[band], BAND_TEXT[band])}>
                  {BAND_LABEL[band]} risk <X className="size-3" aria-label="Remove" />
                </Link>
              )}
              {q && (
                <Link href={link({ q: "", page: "1" })} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-muted px-2 py-0.5 font-medium text-ink-soft">
                  &ldquo;{q}&rdquo; <X className="size-3" aria-label="Remove" />
                </Link>
              )}
              {(band || q) && (
                <Link href={link({ band: "", q: "", page: "1" })} className="font-medium text-brand-700 hover:underline">
                  Clear all
                </Link>
              )}
            </div>

            {model === "rto" ? (
              <MiniTable
                selectable
                remember={false}
                columnsButton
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
                  { key: "risk", label: "RTO Risk", render: (r) => <RiskCell value={r.risk} band={r.band} />, exportValue: (r) => r.risk },
                  { key: "reasons", label: "Main Reasons", wrap: true, render: (r) => <Reasons items={r.reasons} />, exportValue: (r) => r.reasons.join("; ") },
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
              <MiniTable
                selectable
                remember={false}
                columnsButton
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
                  { key: "probability", label: "Drop-off Risk", render: (r) => <RiskCell value={r.probability} band={r.band} />, exportValue: (r) => r.probability },
                  { key: "reasons", label: "Main Reasons", wrap: true, render: (r) => <Reasons items={r.reasons} />, exportValue: (r) => r.reasons.join("; ") },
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
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2 text-sm">
                <span className="text-ink-muted tabular">
                  {formatNumber(from)}–{formatNumber(to)} of {formatNumber(d.total)}
                </span>
                <span className="flex items-center gap-1">
                  <ButtonLink href={link({ page: String(pageNo - 1) })} size="xs" variant="outline" aria-disabled={pageNo <= 1} className={pageNo <= 1 ? "pointer-events-none opacity-50" : ""}>
                    <ChevronLeft className="size-3.5" aria-hidden />
                    Previous
                  </ButtonLink>
                  <span className="px-2 text-xs text-ink-muted tabular">
                    Page {pageNo} of {pages}
                  </span>
                  <ButtonLink href={link({ page: String(pageNo + 1) })} size="xs" variant="outline" aria-disabled={pageNo >= pages} className={pageNo >= pages ? "pointer-events-none opacity-50" : ""}>
                    Next
                    <ChevronRight className="size-3.5" aria-hidden />
                  </ButtonLink>
                </span>
              </div>
            )}

            <Tip>
              {model === "rto" ? (
                <>
                  Before dispatching a <b>High</b> risk COD order, confirm it on a call, ask for a part payment, or check the address and pincode. Click a customer to open their AI
                  profile; a prediction is a guide, not a certainty.
                </>
              ) : (
                <>
                  Call or message <b>High</b> risk customers before their next sowing season: a reminder of what they bought, a crop-specific offer, or a check on their last order
                  (especially after an RTO). Click a name to open their AI profile.
                </>
              )}
            </Tip>
          </Card>
        </>
      )}

      <p className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
        <Brain className="size-3.5" aria-hidden />
        Trained every night on past orders; scores refreshed every hour. Predictions never change orders or customers by themselves.
        <AlertTriangle className="size-3.5 text-warning-ink" aria-hidden /> Use them to prioritise checks and follow-ups.
      </p>
    </>
  );
}
