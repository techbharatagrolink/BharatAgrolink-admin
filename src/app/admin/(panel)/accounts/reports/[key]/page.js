import Link from "next/link";
import { notFound } from "next/navigation";
import { checkPermission } from "@/lib/auth/session";
import { getTableReport } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { PeriodForm, REPORTS, ReportTitle, presets } from "@/components/admin/finance/books/report-parts";

/*
 * Zoho Books table reports, one page for all of them (the API returns columns + rows):
 * Sales by Customer / Item, Customer Balances, Invoice Details, Payments Received, Vendor Balances, Purchases by Vendor,
 * Payable Summary, Journal Report, Detailed General Ledger, Account Type Summary, Business Performance Ratios.
 */

const TITLES = {
  "sales-by-customer": "Sales by Customer", "sales-by-item": "Sales by Item", "customer-balances": "Customer Balance Summary",
  "invoice-details": "Invoice Details", "payments-received": "Payments Received", "vendor-balances": "Vendor Balance Summary",
  "purchases-by-vendor": "Purchases by Vendor", "payables-summary": "Payable Summary", "journal-report": "Journal Report",
  "detailed-general-ledger": "Detailed General Ledger", "account-type-summary": "Account Type Summary",
  "business-performance-ratios": "Business Performance Ratios",
  "service-revenue-by-seller": "Service Revenue by Seller", "service-revenue-by-month": "Service Revenue by Month",
  "customer-refunds": "Customer Refund Register", "refund-credits": "Refund Credits Passbook", "seller-remittance": "Seller Remittance",
  "payment-allocation": "Payment & Fund Allocation", "cod-reconciliation": "COD Reconciliation", "finance-exceptions": "Finance Exceptions",
};
// long reports open on this month, the rest on this financial year (the API default)
const MONTH_FIRST = new Set(["journal-report", "detailed-general-ledger", "seller-remittance"]);

export async function generateMetadata({ params }) {
  const { key } = await params;
  return { title: TITLES[key] ?? "Report" };
}

const fmt = (v) => Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rH = "px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6c718a]";

function Cell({ c, r, first }) {
  const v = r[c.key];
  let text = v ?? "";
  if (c.money && !r._kind) text = v === undefined || v === null || v === "" ? "" : fmt(v);
  else if (c.money && r._kind === "sub") text = v === undefined ? "" : fmt(v);
  else if (c.date && v && /^\d{4}-\d{2}-\d{2}$/.test(v)) text = formatDate(v);
  const own = r._links?.[c.key];
  const href = own || (r._href && (r._hrefKey ? r._hrefKey === c.key : first) ? r._href : null);
  const isDoc = Boolean(href && href.includes("/accounts/invoice?"));
  const negative = c.money && Number(v) < 0;
  return (
    <td className={cn("px-3 py-2 align-top", c.align === "right" && "text-right tabular-nums", negative && "text-[#d6475d]",
      r._kind === "group" && "pt-4 font-semibold text-ink", r._kind === "sub" && "font-medium text-ink-soft")}
      colSpan={r._kind === "group" && first ? 99 : undefined}>
      {href && text !== "" ? (isDoc
        ? <a href={href} target="_blank" rel="noreferrer" className="text-[#408dfb] hover:underline" title="Open the proof">{text}</a>
        : <Link href={href} className="text-[#408dfb] hover:underline" title="Open the entries">{text}</Link>) : text}
    </td>
  );
}

export default async function TableReportPage({ params, searchParams }) {
  const { key } = await params;
  if (!TITLES[key]) notFound();
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title={TITLES[key]} /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const q = { ...sp };
  if (MONTH_FIRST.has(key) && !q.from && !q.to) {
    const m = presets().find((p) => p.key === "this_month");
    q.from = m.from;
    q.to = m.to;
  }
  const result = await getTableReport(key, q, user);
  const d = result.ok ? result.data : null;
  const path = `${REPORTS}/${key}`;
  const asOfBasis = d?.basis === "asOf";

  return (
    <>
      <PageHeader title={TITLES[key]} actions={<Link href={REPORTS} className="text-sm text-[#408dfb] hover:underline">← Reports Center</Link>} />
      <Card>
        {asOfBasis ? (
          <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
            <label className="text-xs text-ink-muted">As of<Input type="date" name="asOf" defaultValue={sp.asOf ?? ""} className="mt-1 w-40" /></label>
            <Button type="submit" size="sm">Run Report</Button>
          </form>
        ) : <PeriodForm path={path} params={q} />}
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <ReportTitle title={d.title} from={d.from} to={d.to} asOf={asOfBasis ? d.asOf : null} />
            {d.note && <p className="px-4 pb-3 text-center text-xs text-ink-soft">{d.note}</p>}
            <div className="overflow-x-auto px-2 pb-6">
              <table className="w-full border-collapse text-[13px]">
                <thead className="border-y border-[#ebeaf2] bg-[#f9f9fb]">
                  <tr>{d.columns.map((c) => <th key={c.key} className={cn(rH, c.align === "right" ? "text-right" : "text-left")}>{c.label}</th>)}</tr>
                </thead>
                <tbody>
                  {d.rows.length === 0 && <tr><td colSpan={d.columns.length} className="px-3 py-10 text-center text-ink-muted">Nothing to show for this period.</td></tr>}
                  {d.rows.map((r, i) => (
                    <tr key={i} className={cn(!r._kind && "border-b border-[#f3f3f7] hover:bg-[#f7f9fc]")}>
                      {r._kind === "group"
                        ? <Cell c={d.columns[0]} r={{ ...r, [d.columns[0].key]: r[d.columns[0].key] ?? r.name }} first />
                        : d.columns.map((c, ci) => <Cell key={c.key} c={c} r={r} first={ci === 0} />)}
                    </tr>
                  ))}
                </tbody>
                {d.totals && (
                  <tfoot>
                    <tr className="border-t-2 border-[#21263c] font-semibold text-ink">
                      {d.columns.map((c) => (
                        <td key={c.key} className={cn("px-3 py-2.5", c.align === "right" && "text-right tabular-nums")}>
                          {d.totals[c.key] === undefined ? "" : c.money ? fmt(d.totals[c.key]) : d.totals[c.key]}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
