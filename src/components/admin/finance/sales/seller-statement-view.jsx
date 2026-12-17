import Link from "next/link";
import { Notice, StatCard, StatGrid } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/form";
import { Button, ButtonLink } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { JournalLink, listHref, Pager, rupee } from "@/components/admin/finance/purchases/purchase-parts";

const KIND = { opening: ["Brought forward", "neutral"], sale: ["Order delivered", "success"], payout: ["Payout paid", "info"], other: ["Adjustment", "warning"] };
const KIND_OPTIONS = [["all", "All"], ["opening", "Brought forward"], ["sale", "Orders delivered"], ["payout", "Payouts"], ["other", "Adjustments"]];

/** Seller statement: summary cards, filters, rows with running balance (server component). */
export function SellerStatementView({ result, sp, base, exportHref }) {
  if (!result.ok) return <Notice tone="warning">{result.message}</Notice>;
  const d = result.data;
  if (d.unavailable) return <Notice tone="info">The statement is not available yet.</Notice>;
  const s = d.summary;
  const keep = { from: sp.from, to: sp.to, kind: sp.kind };
  return (
    <>
      <StatGrid>
        <StatCard label="Opening balance" value={rupee(s.opening)} />
        <StatCard label={`Orders delivered (${s.sales})`} value={rupee(s.orderValue)} />
        <StatCard label="Service charge incl. GST" value={rupee(s.serviceCharge)} />
        <StatCard label="TCS 1%" value={rupee(s.tcs)} />
        <StatCard label={`Paid out (${s.payouts})`} value={rupee(s.paid)} />
        <StatCard label="Balance owed" value={rupee(s.closing)} tone={s.closing < 0 ? "warning" : undefined} />
      </StatGrid>
      <Card className="mt-4">
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <label className="text-xs text-ink-muted">From<Input type="date" name="from" defaultValue={sp.from ?? ""} className="mt-1 w-40" /></label>
          <label className="text-xs text-ink-muted">To<Input type="date" name="to" defaultValue={sp.to ?? ""} className="mt-1 w-40" /></label>
          <label className="text-xs text-ink-muted">Show<Select name="kind" defaultValue={sp.kind ?? "all"} className="mt-1 w-44" options={KIND_OPTIONS.map(([value, label]) => ({ value, label }))} /></label>
          <Button type="submit" size="sm">Apply</Button>
          {exportHref && <ButtonLink href={listHref(exportHref, { from: sp.from, to: sp.to })} size="sm" variant="secondary">Download CSV</ButtonLink>}
        </form>
        <BooksTable>
          <thead>
            <tr>
              <th className={th}>Date</th><th className={th}>Type</th><th className={th}>Order / UTR</th><th className={thR}>Order value</th>
              <th className={thR}>Service charge</th><th className={thR}>TCS</th><th className={thR}>Credit</th><th className={thR}>Debit</th><th className={thR}>Balance</th><th className={th}>Entry</th>
            </tr>
          </thead>
          <tbody>
            {d.rows.length === 0 && <tr><td colSpan={10} className={cn(td, "py-8 text-center text-ink-muted")}>Nothing in this period.</td></tr>}
            {d.rows.map((r) => {
              const [label, tone] = KIND[r.kind] ?? [r.kind, "neutral"];
              return (
                <tr key={r.journalId}>
                  <td className={td}>{formatDate(r.date)}</td>
                  <td className={td}><Badge tone={tone}>{label}</Badge></td>
                  <td className={td}>{r.orderId ? <Link href={`/admin/orders/${encodeURIComponent(r.orderId)}`} className="hover:underline">{r.orderId}</Link> : r.reference ?? "—"}</td>
                  <td className={tdR}><Amount value={r.orderValue} /></td>
                  <td className={tdR}><Amount value={r.serviceCharge} /></td>
                  <td className={tdR}><Amount value={r.tcs} /></td>
                  <td className={tdR}><Amount value={r.credit} /></td>
                  <td className={tdR}><Amount value={r.debit} /></td>
                  <td className={cn(tdR, "font-medium")}><Amount value={r.balance} /></td>
                  <td className={td}><JournalLink id={r.journalId} no={r.journalNo} /></td>
                </tr>
              );
            })}
          </tbody>
        </BooksTable>
        <Pager data={d} href={(p) => listHref(base, keep, { page: p })} />
      </Card>
    </>
  );
}
