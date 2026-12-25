import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight, FileText, Plus, Search } from "lucide-react";
import { Notice } from "@/components/ui/page";
import { Input, Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS, InvoiceLinks, money, SOURCE_LABEL, sourceLabel } from "./books-parts";

/*
 * Zoho Books "All Manual Journals" list, shared by Accounts > Manual Journals and Accounts > Journals (every entry):
 * title ▾ (views), + New, Period filter, DATE / JOURNAL# / REFERENCE NUMBER / STATUS / NOTES / AMOUNT / CREATED BY /
 * REPORTING METHOD, search behind the magnifier, paging at the foot.
 */

const STATUS = { posted: ["PUBLISHED", "text-[#1f9d55]"], draft: ["DRAFT", "text-[#6c718a]"], void: ["VOID", "text-[#d6475d]"] };
const VIEWS = [
  { value: "", label: "All" }, { value: "posted", label: "Published" }, { value: "draft", label: "Draft" }, { value: "void", label: "Void" },
];
const th = "px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6c718a] whitespace-nowrap";
const td = "px-4 py-3 align-top text-[14px]";

export function JournalList({ title, base, result, params, manual, canAdd }) {
  const d = result.ok ? result.data : null;
  const keep = (extra = {}) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: params.q, status: params.status, source: params.source, from: params.from, to: params.to, accountId: params.accountId, search: params.search, showReversed: params.showReversed, ...extra })) {
      if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
    }
    return q.size ? `${base}?${q}` : base;
  };
  const searching = Boolean(params.q || params.from || params.to || params.search || (!manual && params.source));
  const view = VIEWS.find((v) => v.value === (params.status ?? "")) ?? VIEWS[0];
  const pages = d ? Math.max(1, Math.ceil(d.total / d.limit)) : 1;
  const openHref = (id) => `${BOOKS}/journals/${id}${manual ? "?from=manual" : params.source ? `?source=${encodeURIComponent(params.source)}` : ""}`;

  return (
    <div className="-mx-3 -mt-5 min-h-[calc(100vh-4rem)] bg-white sm:-mx-5 lg:-mx-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ebeaf2] px-6 py-4">
        <details className="relative">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-[20px] font-medium text-ink">
            {view.value ? `${view.label} ${title.replace(/^All /, "")}` : title} <ChevronDown className="size-4 text-[#408dfb]" />
          </summary>
          <div className="absolute left-0 z-40 mt-1 w-56 rounded-md border border-line bg-white py-1 shadow-lg">
            {VIEWS.map((v) => <Link key={v.label} href={keep({ status: v.value || undefined, page: undefined })} className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">{v.label}</Link>)}
          </div>
        </details>
        {canAdd && (
          <Link href={`${BOOKS}/manual-journals/new`} className="inline-flex h-9 items-center gap-1 rounded-md bg-[#408dfb] px-3 text-sm font-medium text-white hover:bg-[#2f7ae5]"><Plus className="size-4" />New</Link>
        )}
      </div>

      <form method="get" className="flex flex-wrap items-end gap-3 border-b border-[#ebeaf2] bg-[#fbfbfd] px-6 py-3 text-sm">
        {params.status && <input type="hidden" name="status" value={params.status} />}
        {params.accountId && <input type="hidden" name="accountId" value={params.accountId} />}
        {params.showReversed === "1" && <input type="hidden" name="showReversed" value="1" />}
        <span className="pb-2 text-ink-soft">Period:</span>
        <label className="text-xs text-ink-muted">From<Input type="date" name="from" defaultValue={params.from ?? ""} className="mt-1" /></label>
        <label className="text-xs text-ink-muted">To<Input type="date" name="to" defaultValue={params.to ?? ""} className="mt-1" /></label>
        {searching && <label className="text-xs text-ink-muted">Search<Input name="q" defaultValue={params.q ?? ""} placeholder="Journal#, reference, notes" className="mt-1 w-60" /></label>}
        {searching && !manual && (
          <label className="text-xs text-ink-muted">Transaction type
            <Select name="source" defaultValue={params.source ?? ""} placeholder="All" className="mt-1" options={Object.entries(SOURCE_LABEL).map(([value, label]) => ({ value, label }))} />
          </label>
        )}
        {searching && <input type="hidden" name="search" value="1" />}
        <Button type="submit" size="sm" variant="primary">Apply</Button>
        {(params.from || params.to || params.q || params.source) && <Link href={base} className="pb-2 text-[#408dfb] hover:underline">Clear</Link>}
        {d && (d.showReversed
          ? <Link href={keep({ showReversed: undefined, page: undefined })} className="ml-auto pb-2 text-[#408dfb] hover:underline">Hide reversed entries</Link>
          : d.hiddenReversed > 0 && <Link href={keep({ showReversed: "1", page: undefined })} className="ml-auto pb-2 text-[#408dfb] hover:underline">Show reversed entries ({d.hiddenReversed} hidden)</Link>)}
      </form>

      {!result.ok ? <div className="p-6"><Notice tone="warning">{result.message}</Notice></div> : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead className="border-b border-[#ebeaf2] bg-[#f9f9fb]">
                <tr>
                  <th className={th}>Date</th><th className={th}>Journal#</th><th className={th}>Reference Number</th>
                  {!manual && <th className={th}>Transaction Type</th>}
                  <th className={th}>Status</th><th className={th}>Notes</th><th className={cn(th, "text-right")}>Amount</th>
                  <th className={th}>Created By</th><th className={th}>Reporting Method</th>
                  <th className={cn(th, "w-10 text-right")}>
                    <Link href={searching ? keep({ q: undefined, search: undefined, source: undefined }) : keep({ search: "1" })} title="Search" className="inline-flex text-[#6c718a] hover:text-[#408dfb]"><Search className="size-3.5" /></Link>
                  </th>
                </tr>
              </thead>
              <tbody>
                {d.items.length === 0 && <tr><td colSpan={10} className="px-4 py-12 text-center text-sm text-ink-muted">No journals in this view.</td></tr>}
                {d.items.map((j) => {
                  const [t, tone] = j.reversedById ? ["REVERSED", "text-[#d97706]"] : STATUS[j.status] ?? [j.status, "text-[#6c718a]"];
                  return (
                    <tr key={j.id} className="border-b border-[#f0f0f4] hover:bg-[#f7f9fc]">
                      <td className={cn(td, "whitespace-nowrap")}>{formatDate(j.entryDate)}</td>
                      <td className={td}><Link href={openHref(j.id)} className="text-[#408dfb] hover:underline">{j.journalNo}</Link></td>
                      <td className={cn(td, "max-w-[220px] break-words text-[13px]")}>{j.reference ?? j.sourceRef ?? ""}</td>
                      {!manual && <td className={cn(td, "whitespace-nowrap text-[13px]")}>{sourceLabel(j.source)}</td>}
                      <td className={cn(td, "whitespace-nowrap text-[12px] font-medium", tone)}>{t}</td>
                      <td className={td}>
                        {j.narration ? <span title={j.narration} className="inline-flex text-[#6c718a]"><FileText className="size-4" /></span> : null}
                        {j.hasDocuments && <InvoiceLinks journal={j.id} compact className="ml-2" />}
                      </td>
                      <td className={cn(td, "whitespace-nowrap text-right tabular-nums")}>₹{money(j.total)}</td>
                      <td className={cn(td, "text-[13px]")}>{j.createdBy?.name || "System"}</td>
                      <td className={cn(td, "whitespace-nowrap text-[13px]")}>Accrual and Cash</td>
                      <td className={td} />
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between px-6 py-3 text-sm">
            <span className="text-ink">Total Count: <span className="font-medium">{d.total}</span></span>
            <span className="flex items-center rounded-md border border-[#e4e4ec]">
              {d.page > 1 ? <Link href={keep({ page: d.page - 1 > 1 ? d.page - 1 : undefined })} className="px-2 py-1.5 text-[#408dfb]" aria-label="Previous page"><ChevronLeft className="size-4" /></Link> : <span className="px-2 py-1.5 text-[#c5c7d4]"><ChevronLeft className="size-4" /></span>}
              <span className="px-1 tabular-nums">{d.total ? (d.page - 1) * d.limit + 1 : 0} - {Math.min(d.page * d.limit, d.total)}</span>
              {d.page < pages ? <Link href={keep({ page: d.page + 1 })} className="px-2 py-1.5 text-[#408dfb]" aria-label="Next page"><ChevronRight className="size-4" /></Link> : <span className="px-2 py-1.5 text-[#c5c7d4]"><ChevronRight className="size-4" /></span>}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
