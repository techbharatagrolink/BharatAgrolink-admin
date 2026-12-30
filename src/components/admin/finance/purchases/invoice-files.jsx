import Link from "next/link";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS, invoiceHref } from "@/components/admin/finance/books/books-parts";
import { RupeesForm } from "@/components/admin/finance/purchases/rupees-form";

const blue = "text-[#408dfb] hover:underline";
const h = "px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6c718a]";
const DOC = { expense: ["expenses", "Expense"], bill: ["bills", "Bill"] };
const NOTE = {
  proof: "Kept as proof: its charge is already in the books.",
  void: "Cancelled by the provider: no entry.",
  voided: "Its entry was voided.",
  waiting: "Waiting: its entry is made by the automatic run once the bank statement for that date is in.",
  review: "Needs a check: enter it by hand.",
};
const noteOf = (r) => {
  if (r.state === "proof" && r.date && r.date < "2026-04-01") return "Dated before the books start (1 Apr 2026): no entry.";
  if (r.state === "proof" && r.total === 0) return "Nothing was charged: no entry.";
  if (r.state === "proof" && r.linkEntity === "seller") return "Seller's invoice, kept here: its order entries come from the orders.";
  if (r.state === "proof" && r.currency === "USD") return "Receipt of an invoice already listed here.";
  return NOTE[r.state];
};
const amount = (r) => (r.total === null ? "—" : `${r.currency === "USD" ? "$" : "₹"}${r.total.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

/** Invoice PDFs that came in from Google Drive for one provider or seller, each with the entry it is on. */
export function InvoiceFiles({ rows, canAdd = false, className }) {
  if (!rows?.length) return null;
  return (
    <div className={cn("rounded-md border border-[#ebeaf2] bg-white", className)}>
      <h3 className="px-4 py-3 text-[15px] font-medium text-ink">Invoices from Google Drive <span className="text-xs text-ink-soft">({rows.length})</span></h3>
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="border-y border-[#ebeaf2] bg-[#f9f9fb]"><tr><th className={cn(h, "text-left")}>Date</th><th className={cn(h, "text-left")}>Invoice#</th><th className={cn(h, "text-right")}>Amount</th><th className={cn(h, "text-left")}>Entry</th><th className={cn(h, "text-left")}>Invoice</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-[#f0f0f4] align-top">
                <td className="whitespace-nowrap px-3 py-2">{r.date ? formatDate(r.date) : "—"}</td>
                <td className="max-w-[220px] truncate px-3 py-2" title={r.file}>{r.invoiceNo ?? r.file}</td>
                <td className="px-3 py-2 text-right tabular-nums">{amount(r)}</td>
                <td className="px-3 py-2">
                  {r.journalId ? (
                    <span className="inline-flex gap-3">
                      {DOC[r.linkEntity] && <Link href={`${BOOKS}/purchases/${DOC[r.linkEntity][0]}/${r.linkId}`} className={blue}>{DOC[r.linkEntity][1]}</Link>}
                      <Link href={`${BOOKS}/journals/${r.journalId}`} className={blue}>Journal</Link>
                    </span>
                  ) : (
                    <div className="max-w-md text-ink-soft">
                      {r.why ?? noteOf(r)}
                      {r.state === "review" && r.currency === "USD" && canAdd && <RupeesForm id={r.id} />}
                    </div>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-2"><a href={r.docKey ? invoiceHref({ docKey: r.docKey }) : r.driveUrl} target="_blank" rel="noopener noreferrer" className={blue}>{r.docKey ? "View PDF" : "Open in Drive"}</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
