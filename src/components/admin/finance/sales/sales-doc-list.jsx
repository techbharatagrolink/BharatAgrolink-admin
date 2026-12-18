import Link from "next/link";
import { Notice } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BooksTable, InvoiceLinks, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { JournalLink, listHref, Pager } from "@/components/admin/finance/purchases/purchase-parts";
import { SALES, SalesStatus, SOURCE_LABEL, SourceBadge } from "@/components/admin/finance/sales/sales-parts";

/** Invoices / credit notes table with source, status, customer, search and date filters (server component). */
export function SalesDocList({ result, sp, base, sources, statuses, empty }) {
  const d = result.ok ? result.data : null;
  const keep = { source: sp.source, status: sp.status, customerId: sp.customerId, q: sp.q, from: sp.from, to: sp.to };
  return (
    <Card>
      <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
        <Select name="source" defaultValue={sp.source ?? "all"} className="w-48"
          options={sources.map((s) => ({ value: s, label: s === "all" ? "All sources" : SOURCE_LABEL[s] ?? s }))} />
        <Select name="status" defaultValue={sp.status ?? "all"} className="w-40"
          options={statuses.map((s) => ({ value: s, label: s === "all" ? "All (not void)" : s[0].toUpperCase() + s.slice(1) }))} />
        <Input name="q" defaultValue={sp.q ?? ""} placeholder="Number, customer, GSTIN" className="w-56" />
        <Input type="date" name="from" defaultValue={sp.from ?? ""} className="w-40" />
        <Input type="date" name="to" defaultValue={sp.to ?? ""} className="w-40" />
        {sp.customerId && <input type="hidden" name="customerId" value={sp.customerId} />}
        <Button type="submit" size="sm">Filter</Button>
      </form>
      {!d ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
        <>
          <p className="px-4 pt-3 text-xs text-ink-muted">{d.total} document(s) · total <Amount value={d.amount} /> · due <Amount value={d.due} /></p>
          <BooksTable>
            <thead>
              <tr>
                <th className={th}>Date</th><th className={th}>Number</th><th className={th}>Customer</th><th className={th}>Source</th>
                <th className={th}>Status</th><th className={th}>Entry</th><th className={thR}>Taxable</th><th className={thR}>GST</th><th className={thR}>Total</th><th className={thR}>Due</th><th className={th}>Invoice</th>
              </tr>
            </thead>
            <tbody>
              {d.rows.length === 0 && <tr><td colSpan={11} className={cn(td, "py-8 text-center text-ink-muted")}>{empty}</td></tr>}
              {d.rows.map((x) => (
                <tr key={x.id} className={cn(x.status === "void" && "opacity-55")}>
                  <td className={td}>{formatDate(x.date)}</td>
                  <td className={td}><Link href={`${SALES}/invoices/${x.id}`} className="font-medium text-brand-700 hover:underline">{x.no}</Link></td>
                  <td className={td}>{x.customer}</td>
                  <td className={td}><SourceBadge source={x.source} /></td>
                  <td className={td}><SalesStatus status={x.status} dueDate={x.dueDate} settledBy={x.settledBy} /></td>
                  <td className={td}>{x.settledBy === "payout" ? <span className="text-xs text-ink-muted">At delivery</span> : <JournalLink id={x.journal?.id} no={x.journal?.no} />}</td>
                  <td className={tdR}><Amount value={x.taxable} /></td>
                  <td className={tdR}><Amount value={x.cgst + x.sgst + x.igst} /></td>
                  <td className={tdR}><Amount value={x.total} /></td>
                  <td className={tdR}><Amount value={x.due} /></td>
                  <td className={td}>{x.status === "void" ? <span className="text-ink-muted">—</span> : <InvoiceLinks docKey={`sales:${x.id}`} compact />}</td>
                </tr>
              ))}
            </tbody>
          </BooksTable>
          <Pager data={d} href={(p) => listHref(base, keep, { page: p })} />
        </>
      )}
    </Card>
  );
}
