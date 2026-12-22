import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getTransactionProof } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS, BOOKS_PERMISSION, BooksTable, InvoiceLinks, sourceLabel, td, tdR, th, thR, ZStatus } from "@/components/admin/finance/books/books-parts";
import { PeriodForm, REPORTS, ReportTitle } from "@/components/admin/finance/books/report-parts";

export const metadata = { title: "Transaction Proof" };

/*
 * Every posted entry with the outside record behind it. Strong = bank line, Razorpay id, UTR, tax invoice, Delhivery
 * wallet transaction or vendor invoice#. Internal = only our / Zoho's record. Missing = nothing to show an auditor.
 */

const LEVEL = { strong: { label: "Proof", tone: "success" }, internal: { label: "Internal record", tone: "warning" }, missing: { label: "Missing", tone: "danger" } };
const KEEP = ["from", "to", "source", "level", "q"];
const DOC_SOURCES = ["order_delivery", "sales_doc", "order_payment", "order_cancel", "seller_payout", "vendor_payment"];

export default async function TransactionProofPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Transaction Proof" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getTransactionProof(params, user);
  const d = result.ok ? result.data : null;
  const pages = d ? Math.max(1, Math.ceil(d.total / d.limit)) : 1;
  const query = (extra = {}) => {
    const q = new URLSearchParams();
    for (const k of KEEP) if (params[k]) q.set(k, params[k]);
    for (const [k, v] of Object.entries(extra)) { if (v) q.set(k, String(v)); else q.delete(k); }
    return q.toString();
  };
  const base = `${REPORTS}/transaction-proof`;
  const csv = `/admin/accounts/report-export?report=transaction-proof&${query({ from: d?.from, to: d?.to })}`;
  const all = d ? d.summary.strong + d.summary.internal + d.summary.missing : 0;

  return (
    <>
      <PageHeader
        title="Transaction Proof"
        description="Each posted entry with the record that proves it: bank statement line, Razorpay id, UTR, invoice, courier transaction or vendor invoice."
        actions={<ButtonLink href={csv} prefetch={false}>Export CSV</ButtonLink>}
      />
      {d && (
        <div className="mb-4 grid gap-3 sm:grid-cols-4">
          {[["", "All entries", all, "text-ink"], ["strong", "With proof", d.summary.strong, "text-[#12a453]"], ["internal", "Internal record only", d.summary.internal, "text-[#e88d14]"], ["missing", "Proof missing", d.summary.missing, "text-[#f26a3c]"]].map(([lv, label, n, tone]) => (
            <Link key={label} href={`${base}?${query({ level: lv, page: null })}`} className={cn("rounded-lg border bg-white px-4 py-3 hover:border-[#408dfb]", (params.level ?? "") === lv ? "border-[#408dfb]" : "border-line")}>
              <div className="text-xs text-ink-muted">{label}</div>
              <div className={cn("text-2xl tabular-nums", tone)}>{formatNumber(n)}</div>
            </Link>
          ))}
        </div>
      )}
      <Card>
        <PeriodForm path={base} params={params} extra={{ source: params.source, level: params.level, q: params.q }}>
          {d && (
            <>
              <label className="text-xs text-ink-muted">Entry type
                <Select name="source" defaultValue={params.source ?? ""} className="mt-1 w-52">
                  <option value="">All</option>
                  {d.bySource.map((s) => <option key={s.source} value={s.source}>{sourceLabel(s.source)} ({s.strong + s.internal + s.missing})</option>)}
                </Select>
              </label>
              <label className="text-xs text-ink-muted">Proof
                <Select name="level" defaultValue={params.level ?? ""} className="mt-1 w-40">
                  <option value="">All</option>
                  <option value="strong">With proof</option>
                  <option value="internal">Internal record only</option>
                  <option value="missing">Missing</option>
                </Select>
              </label>
              <label className="text-xs text-ink-muted">Search<Input name="q" defaultValue={params.q ?? ""} placeholder="JV#, reference, narration" className="mt-1 w-48" /></label>
            </>
          )}
        </PeriodForm>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : d.rows.length === 0 ? (
          <EmptyState title="No entries" description="No posted entry matches these filters." />
        ) : (
          <>
            <ReportTitle title="Transaction Proof" from={d.from} to={d.to} basis={null} />
            <BooksTable>
              <thead>
                <tr><th className={th}>Date</th><th className={th}>Entry#</th><th className={th}>Type</th><th className={th}>Narration</th><th className={thR}>Amount (₹)</th><th className={th}>Proof</th><th className={th}>Status</th></tr>
              </thead>
              <tbody>
                {d.rows.map((r) => (
                  <tr key={r.id}>
                    <td className={cn(td, "whitespace-nowrap")}>{formatDate(r.date)}</td>
                    <td className={cn(td, "whitespace-nowrap")}><Link href={`${BOOKS}/journals/${r.id}`} className="text-[#408dfb] hover:underline">{r.journalNo}</Link></td>
                    <td className={cn(td, "whitespace-nowrap text-xs")}>{sourceLabel(r.source)}</td>
                    <td className={cn(td, "max-w-sm text-xs text-ink-soft")}>{r.narration}</td>
                    <td className={tdR}><Amount value={r.amount} /></td>
                    <td className={cn(td, "text-xs")}>
                      {r.proofs.length === 0 && <span className="text-ink-muted">—</span>}
                      {r.proofs.map((p, i) => <div key={i}><span className="text-ink-muted">{p.label}{p.detail ? ":" : ""}</span> {p.detail}</div>)}
                      {DOC_SOURCES.includes(r.source) && <InvoiceLinks journal={r.id} compact className="mt-1" />}
                    </td>
                    <td className={td}><ZStatus tone={LEVEL[r.level].tone}>{LEVEL[r.level].label}</ZStatus></td>
                  </tr>
                ))}
              </tbody>
            </BooksTable>
            <div className="flex items-center justify-between px-4 py-3 text-xs text-ink-muted">
              <span>{formatNumber(d.total)} entries · page {d.page} of {pages}</span>
              <span className="flex gap-2">
                {d.page > 1 && <ButtonLink href={`${base}?${query({ page: d.page - 1 })}`} size="xs">Previous</ButtonLink>}
                {d.page < pages && <ButtonLink href={`${base}?${query({ page: d.page + 1 })}`} size="xs">Next</ButtonLink>}
              </span>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
