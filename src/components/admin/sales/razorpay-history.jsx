import { Suspense } from "react";
import Link from "next/link";
import { formatDateTime, formatINR } from "@/lib/format";
import { RAZORPAY_METHODS, RAZORPAY_STATUSES } from "@/lib/services/admin/razorpay-history";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Notice, StatCard, StatGrid } from "@/components/ui/page";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { RazorpayExport } from "@/components/admin/sales/razorpay-export";
import { RazorpayReloadReset } from "@/components/admin/sales/razorpay-reload-reset";
import { SmartSearchField } from "@/components/ui/smart-search-field";

/*
 * Razorpay payment history on the Sales Dashboard (super admins only). Server-rendered: the filters are a
 * plain GET form on the host page (`path`) with rzp_* query params, so the rest of the dashboard is unaffected.
 * The dates are its own ?rzp_from=&rzp_to=, apart from the top bar's date: never remembered, dropped by Clear and
 * by a reload. With none picked the API lists the newest payments (range.recent), and the filters search those.
 * Clicking a row opens every column in the quick view; "Export all" downloads every matching payment.
 */

const DEFAULT_PATH = "/admin/dashboards/orders";
const ANCHOR = "razorpay-history";
const STATUS_TONE = { captured: "success", authorized: "info", created: "warning", failed: "danger", refunded: "neutral" };
const METHOD_LABEL = Object.fromEntries(RAZORPAY_METHODS.map((m) => [m.value, m.label]));

const dash = <span className="text-ink-muted">—</span>;
const mono = (v) => (v ? <span className="font-mono text-small break-all">{v}</span> : dash);
const text = (v) => (v ? v : dash);
const money = (v) => (v == null ? dash : formatINR(v));

/** The rzp_* query params of the page, as service filters. */
export function razorpayParams(sp = {}) {
  const one = (k) => {
    const v = sp[`rzp_${k}`];
    return (Array.isArray(v) ? v[0] : v) ?? "";
  };
  // own rzp_from / rzp_to, not the top bar's from / to: the dates here are not remembered, so Clear and a
  // reload (RazorpayReloadReset) drop them and the API's default range applies
  return { from: one("from"), to: one("to"), status: one("status"), method: one("method"), q: one("q"), page: one("page") };
}

function hrefFor(path, filters, page) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...filters, page: page > 1 ? String(page) : "" })) if (v) q.set(`rzp_${k}`, v);
  const s = q.toString();
  return `${path}${s ? `?${s}` : ""}#${ANCHOR}`;
}

function paymentMeans(r) {
  if (r.method === "upi") return r.vpa || "";
  if (r.method === "card") return [r.cardNetwork, r.cardLast4 && `•••• ${r.cardLast4}`, r.cardType].filter(Boolean).join(" ");
  if (r.method === "netbanking") return r.bank || "";
  if (r.method === "wallet") return r.wallet || "";
  return r.bank || r.wallet || "";
}

const tenDigits = (v) => String(v ?? "").replace(/\D/g, "").slice(-10);

/**
 * Customer of the payment: the name and phone of the order it is linked to (from our orders); without an order,
 * what was typed at Razorpay. When the payer's Razorpay phone differs from the order's, it is shown too.
 */
function CustomerCell({ r }) {
  const phone = r.customerPhone || tenDigits(r.contact);
  const email = r.customerEmail || r.email;
  const payer = tenDigits(r.contact);
  if (!r.customer && !phone && !email) return dash;
  return (
    <span className="flex min-w-36 flex-col">
      {r.customer ? <span className="font-medium text-ink">{r.customer}</span> : null}
      {phone ? (
        <a href={`tel:${phone}`} className="text-small text-ink-soft tabular hover:text-brand-700 hover:underline">
          {phone}
        </a>
      ) : null}
      {email ? <span className="text-small break-all text-ink-muted">{email}</span> : null}
      {r.customerPhone && payer && payer !== r.customerPhone ? <span className="text-micro text-ink-muted">Paid from {payer}</span> : null}
    </span>
  );
}

const COLUMNS = [
  {
    key: "paymentId",
    label: "Payment ID",
    render: (r) => (
      <span className="flex flex-col items-start gap-0.5">
        <span className="font-mono text-small font-medium text-ink">{r.paymentId}</span>
        {/* fetched by the smart search from outside the loaded list (an older payment) */}
        {r.foundBy === "lookup" && <Badge tone="info">Found by search</Badge>}
      </span>
    ),
    exportValue: (r) => r.paymentId,
  },
  { key: "createdAt", label: "Date & time", render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.createdAt)}</span>, exportValue: (r) => formatDateTime(r.createdAt) },
  { key: "amount", label: "Amount", align: "right", render: (r) => <span className="font-medium text-ink tabular">{formatINR(r.amount)}</span>, exportValue: (r) => r.amount },
  { key: "status", label: "Status", render: (r) => <Badge tone={STATUS_TONE[r.status] ?? "neutral"} dot>{r.status || "—"}</Badge>, exportValue: (r) => r.status },
  { key: "utr", label: "UTR / RRN", render: (r) => mono(r.utr), exportValue: (r) => r.utr },
  { key: "method", label: "Method", render: (r) => text(METHOD_LABEL[r.method] ?? r.method), exportValue: (r) => r.method },
  { key: "means", label: "Paid from", render: (r) => text(paymentMeans(r)), exportValue: (r) => paymentMeans(r) },
  {
    key: "orderId",
    label: "Order",
    render: (r) =>
      r.orderId ? (
        <Link href={`/admin/orders/${encodeURIComponent(r.orderId)}`} className="font-medium text-brand-700 hover:underline">{r.orderId}</Link>
      ) : r.pendingOrderId ? (
        <span className="text-ink-soft">{r.pendingOrderId} <span className="text-ink-muted">(pending)</span></span>
      ) : (
        <span className="text-ink-muted">{r.linkedVia || "Not linked"}</span>
      ),
    exportValue: (r) => r.orderId || r.pendingOrderId,
  },
  { key: "salesPerson", label: "Sales person", render: (r) => text(r.salesPerson), exportValue: (r) => r.salesPerson },
  {
    key: "contact",
    label: "Customer",
    render: (r) => <CustomerCell r={r} />,
    exportValue: (r) => [r.customer, r.customerPhone || r.contact, r.customerEmail || r.email].filter(Boolean).join(" · "),
  },
  { key: "customerPhone", label: "Customer phone", render: (r) => text(r.customerPhone || tenDigits(r.contact)), exportValue: (r) => r.customerPhone || tenDigits(r.contact) },
  { key: "fee", label: "Fee + GST", align: "right", render: (r) => (r.fee == null ? dash : <span className="tabular">{formatINR(r.fee)}<span className="block text-micro text-ink-muted">GST {formatINR(r.tax ?? 0)}</span></span>), exportValue: (r) => r.fee ?? "" },
  { key: "net", label: "Net", align: "right", render: (r) => money(r.net), exportValue: (r) => r.net ?? "" },
  { key: "amountRefunded", label: "Refunded", align: "right", render: (r) => (r.amountRefunded > 0 ? <span className="tabular">{formatINR(r.amountRefunded)}<span className="block text-micro text-ink-muted">{r.refundStatus}</span></span> : dash), exportValue: (r) => r.amountRefunded },
  { key: "razorpayOrderId", label: "Razorpay order", render: (r) => mono(r.razorpayOrderId), exportValue: (r) => r.razorpayOrderId },
  { key: "rrn", label: "RRN", render: (r) => mono(r.rrn), exportValue: (r) => r.rrn },
  { key: "upiTransactionId", label: "UPI txn ID", render: (r) => mono(r.upiTransactionId), exportValue: (r) => r.upiTransactionId },
  { key: "bankTransactionId", label: "Bank txn ID", render: (r) => mono(r.bankTransactionId), exportValue: (r) => r.bankTransactionId },
  { key: "authCode", label: "Auth code", render: (r) => mono(r.authCode), exportValue: (r) => r.authCode },
  { key: "arn", label: "ARN", render: (r) => mono(r.arn), exportValue: (r) => r.arn },
  { key: "description", label: "Description", wrap: true, render: (r) => text(r.description), exportValue: (r) => r.description },
  { key: "notes", label: "Notes", wrap: true, render: (r) => text(r.notes), exportValue: (r) => r.notes },
  {
    key: "error",
    label: "Failure reason",
    wrap: true,
    render: (r) => (r.errorDescription || r.errorCode ? <span className="text-danger-ink">{[r.errorDescription, r.errorReason && `(${r.errorReason.replace(/_/g, " ")})`].filter(Boolean).join(" ") || r.errorCode}</span> : dash),
    exportValue: (r) => [r.errorCode, r.errorDescription, r.errorReason].filter(Boolean).join(" · "),
  },
];

const SEARCH_HELP =
  "Type anything, in any order. IDs (pay_…, order_…, our order ID), phone, email and customer name also find older payments. " +
  "Words like failed, paid, pending, refunded, upi, card, net banking, and amounts (₹500, >1000, 500-2000) narrow the list.";
const EXAMPLES = ["failed upi", "paid >5000", "₹499", "9876543210", "BAO-6430"];

/** How the API read the search box, with example searches when the box is empty. */
function SearchUnderstood({ path, filters, search }) {
  if (!filters.q) {
    return (
      <p className="flex flex-wrap items-center gap-1.5 border-b border-line px-4 py-2 text-small text-ink-muted">
        Try:
        {EXAMPLES.map((q) => (
          <Link key={q} href={hrefFor(path, { ...filters, q }, 1)} className="rounded-full border border-line px-2 py-0.5 text-ink-soft hover:border-brand-600 hover:text-brand-700">
            {q}
          </Link>
        ))}
      </p>
    );
  }
  if (!search?.understood?.length) return null;
  return (
    <p className="flex flex-wrap items-center gap-1.5 border-b border-line px-4 py-2 text-small text-ink-muted">
      Searching for
      {search.understood.map((p, i) => (
        <span key={i} className="rounded-full bg-brand-50 px-2 py-0.5 text-brand-700">
          {p.label}: <b className="font-semibold">{p.value}</b>
        </span>
      ))}
      {search.lookedUp > 0 && <span>· {search.lookedUp} older payment{search.lookedUp === 1 ? "" : "s"} fetched from Razorpay</span>}
    </p>
  );
}

function Filters({ path, filters, range }) {
  return (
    // keyed on the filters: the inputs keep their own state, so Clear (same page, new URL) must remount them
    <form key={JSON.stringify(filters)} className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3" action={`${path}#${ANCHOR}`}>
      <label className="flex flex-col gap-1 text-xs text-ink-muted">
        Smart search
        <SmartSearchField hint={false}
          name="rzp_q"
          defaultValue={filters.q}
          placeholder="Anything: pay_…, order ID, UTR, phone, name, failed upi >1000"
          title={SEARCH_HELP}
          className="h-9 w-80 max-w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink"
        />
      </label>
      <div className="flex w-full flex-col gap-1 text-xs text-ink-muted sm:w-64">
        Date range (max 92 days)
        {/* only dates the user picked; with none, the newest payments are listed (no date filter) */}
        <DateRangePicker
          fromName="rzp_from"
          toName="rzp_to"
          defaultFrom={filters.from}
          defaultTo={filters.to}
          placeholder="All dates (newest first)"
          applyLabel="Done"
        />
      </div>
      <label className="flex flex-col gap-1 text-xs text-ink-muted">
        Status
        <select name="rzp_status" defaultValue={filters.status} className="h-9 rounded-lg border border-line-strong bg-surface px-2 text-sm text-ink">
          <option value="">All</option>
          {RAZORPAY_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-ink-muted">
        Method
        <select name="rzp_method" defaultValue={filters.method} className="h-9 rounded-lg border border-line-strong bg-surface px-2 text-sm text-ink">
          <option value="">All</option>
          {RAZORPAY_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
      </label>
      <button type="submit" className="h-9 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white">Apply</button>
      {/* clears everything, dates included */}
      <Link href={hrefFor(path, {}, 1)} className="h-9 px-2 text-sm leading-9 text-ink-muted hover:text-ink">Clear</Link>
    </form>
  );
}

const istToday = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const daysBefore = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) - n * 86400e3).toISOString().slice(0, 10);
const fmtDay = (ymd) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Nothing found: says which days were searched (often just today, from the top bar) and offers wider ranges. */
function Empty({ path, filters, range }) {
  const filtered = Boolean(filters.q || filters.status || filters.method);
  if (range.recent) {
    // no dates picked: the newest payments were searched
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
        <p className="max-w-xl text-sm text-ink-soft">
          {filtered
            ? "No Razorpay payment matches this search. Payment IDs, order IDs, phone numbers, emails and customer names are also looked up beyond the newest payments; for a UTR or an amount of an older payment, pick a date range."
            : "No Razorpay payments yet."}
        </p>
        {filtered && (
          <ButtonLink size="sm" variant="secondary" href={hrefFor(path, {}, 1)}>
            Clear filters
          </ButtonLink>
        )}
      </div>
    );
  }
  const today = istToday();
  const same = range.from === range.to;
  const wider = [
    { label: "Yesterday", from: daysBefore(today, 1), to: daysBefore(today, 1) },
    { label: "Last 7 days", from: daysBefore(today, 6), to: today },
    { label: "Last 30 days", from: daysBefore(today, 29), to: today },
  ].filter((w) => !(w.from === range.from && w.to === range.to));
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <p className="text-sm text-ink-soft">
        No Razorpay payments {same ? `on ${fmtDay(range.from)}` : `from ${fmtDay(range.from)} to ${fmtDay(range.to)}`}
        {filtered ? " for these filters" : ""}.
        {range.to === today && same && !filtered ? " None have come in yet today." : ""}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {wider.map((w) => (
          <ButtonLink key={w.label} size="sm" variant="secondary" href={hrefFor(path, { ...filters, from: w.from, to: w.to }, 1)}>
            {w.label}
          </ButtonLink>
        ))}
        {filtered && (
          <ButtonLink size="sm" variant="secondary" href={hrefFor(path, {}, 1)}>
            Clear filters
          </ButtonLink>
        )}
      </div>
    </div>
  );
}

function Pager({ path, meta, filters }) {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm">
      <span className="text-ink-muted">
        {/* all payments (nothing applied): the account's size is not known up front, only whether there is more */}
        {meta.hasMore != null && meta.total == null ? `Page ${meta.page} · newest first` : `Page ${meta.page} of ${meta.totalPages} · ${meta.total} payments`}
      </span>
      <div className="flex gap-2">
        {meta.page > 1 && <ButtonLink href={hrefFor(path, filters, meta.page - 1)} size="sm">Previous</ButtonLink>}
        {meta.page < meta.totalPages && <ButtonLink href={hrefFor(path, filters, meta.page + 1)} size="sm">Next</ButtonLink>}
      </div>
    </div>
  );
}

/** data: the API payload, or null with `error` when it could not be loaded. */
// super admin only (the sales team's list leaves them out): Razorpay's fee and the net
const FULL_ONLY = new Set(["fee", "net"]);
const SALES_COLUMNS = COLUMNS.filter((c) => !FULL_ONLY.has(c.key));

/** full: super admin (totals, fee / net, Export); else the sales team's list and filters only. */
export function RazorpayHistory({ data, error, filters, path = DEFAULT_PATH, full = true }) {
  const s = full ? data?.summary : null;
  const recent = Boolean(data?.range?.recent);
  // Export uses the range the API settled on (none when it listed the newest payments), so it matches the table.
  const exportFilters = recent ? { ...filters, page: "" } : { ...filters, from: data?.range?.from ?? filters.from, to: data?.range?.to ?? filters.to, page: "" };
  // no dates picked: say "all payments" (no range), so it does not read as a filter that was applied
  const shown = recent ? "all payments, newest first" : data ? `${fmtDay(data.range.from)} to ${fmtDay(data.range.to)}` : "";
  return (
    <Card className="mt-4 scroll-mt-20" id={ANCHOR}>
      <CardHeader
        title="Razorpay payment history"
        description={
          data
            ? `Live from Razorpay · ${shown} · updated ${formatDateTime(data.fetchedAt)} (refreshes every 2 minutes). Click a row for all details.`
            : "Live from Razorpay."
        }
        actions={data && full ? <RazorpayExport filters={exportFilters} /> : null}
      />
      <Suspense fallback={null}>
        <RazorpayReloadReset />
      </Suspense>
      <Filters path={path} filters={filters} range={data?.range} />
      {data && <SearchUnderstood path={path} filters={filters} search={data.search} />}
      {error ? (
        <div className="p-4">
          <Notice tone="danger" title="Could not load the Razorpay payments">{error}</Notice>
        </div>
      ) : (
        <>
          {s && (
            <div className="border-b border-line p-4">
              {data.summaryOf ? <p className="mb-2 text-small text-ink-muted">Totals of the newest {data.summaryOf.toLocaleString("en-IN")} payments. Pick a date range for the totals of a period.</p> : null}
              <StatGrid>
                <StatCard label="Captured" value={formatINR(s.captured.amount, { compact: true })} hint={`${s.captured.count} payments`} tone="brand" />
                <StatCard label="Razorpay fee + GST" value={formatINR(s.fee, { compact: true })} hint={`GST ${formatINR(s.tax)}`} tone="neutral" />
                <StatCard label="Refunded" value={formatINR(s.refunded.amount, { compact: true })} hint={`${s.refunded.count} payments`} tone="info" />
                <StatCard label="Net (after fee & refunds)" value={formatINR(s.net, { compact: true })} tone="brand" />
                <StatCard label="Failed" value={formatINR(s.failed.amount, { compact: true })} hint={`${s.failed.count} payments`} tone="warning" />
              </StatGrid>
            </div>
          )}
          {data?.truncated && (
            <div className="px-4 pt-3">
              <Notice tone={recent ? "info" : "warning"}>
                {recent
                  ? "Showing the newest 1,000 Razorpay payments. Pick a date range to see older ones."
                  : "Razorpay returned more payments than can be read at once for this range; only the newest are shown. Pick a shorter date range."}
              </Notice>
            </div>
          )}
          {data && !data.rows?.length ? (
            <Empty path={path} filters={filters} range={data.range} />
          ) : (
            <MiniTable columns={full ? COLUMNS : SALES_COLUMNS} rows={data?.rows ?? []} empty="No Razorpay payments for these filters." columnsButton remember />
          )}
          <Pager path={path} meta={data?.meta} filters={exportFilters} />
        </>
      )}
    </Card>
  );
}
