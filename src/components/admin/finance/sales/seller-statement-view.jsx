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
  const byPayout = d.view === "payouts";
  const keep = { from: sp.from, to: sp.to, kind: sp.kind, view: byPayout ? "payouts" : undefined };
  const tab = (on, label, view) => (
    <Link href={listHref(base, { from: sp.from, to: sp.to, kind: sp.kind, view })}
      className={cn("border-b-2 px-1 pb-2 text-[14px]", on ? "border-[#408dfb] text-ink" : "border-transparent text-ink-muted hover:text-ink")}>{label}</Link>
  );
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
        <div className="flex gap-6 border-b border-line px-4 pt-3">
          {tab(!byPayout, "Line by line", undefined)}
          {tab(byPayout, "By payout", "payouts")}
        </div>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <label className="text-xs text-ink-muted">From<Input type="date" name="from" defaultValue={sp.from ?? ""} className="mt-1 w-40" /></label>
          <label className="text-xs text-ink-muted">To<Input type="date" name="to" defaultValue={sp.to ?? ""} className="mt-1 w-40" /></label>
          {byPayout && <input type="hidden" name="view" value="payouts" />}
          {!byPayout && <label className="text-xs text-ink-muted">Show<Select name="kind" defaultValue={sp.kind ?? "all"} className="mt-1 w-44" options={KIND_OPTIONS.map(([value, label]) => ({ value, label }))} /></label>}
          <Button type="submit" size="sm">Apply</Button>
          {exportHref && <ButtonLink href={listHref(exportHref, { from: sp.from, to: sp.to })} size="sm" variant="secondary">Download CSV</ButtonLink>}
        </form>
        {byPayout ? <PayoutGroups rows={d.rows} /> : <BooksTable>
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
        </BooksTable>}
        <Pager data={d} href={(p) => listHref(base, keep, { page: p })} />
      </Card>
    </>
  );
}

/** "By payout": every payout (one UTR) with the order lines it paid under it, line by line. */
function PayoutGroups({ rows }) {
  if (rows.length === 0) return <p className="px-4 py-8 text-center text-sm text-ink-muted">No payouts in this period.</p>;
  return (
    <BooksTable>
      <thead>
        <tr>
          <th className={th}>Date / Order</th><th className={th}>UTR / Item</th><th className={thR}>Order value</th><th className={thR}>Service charge</th>
          <th className={thR}>TCS</th><th className={thR}>Paid</th><th className={th}>Entry</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const lines = r.lines ?? [];
          const sum = (k) => lines.reduce((t, l) => t + (Number(l[k]) || 0), 0);
          return [
            <tr key={`p${r.journalId}`} className="bg-[#f7f9fc] font-medium">
              <td className={td}>{formatDate(r.date)}</td>
              <td className={td}>{r.reference ?? "—"} <span className="ml-1 text-xs font-normal text-ink-muted">{lines.length} line{lines.length === 1 ? "" : "s"}</span></td>
              <td className={tdR}><Amount value={sum("orderValue")} /></td>
              <td className={tdR}><Amount value={sum("serviceCharge")} /></td>
              <td className={tdR}><Amount value={sum("tcs")} /></td>
              <td className={tdR}><Amount value={r.debit} /></td>
              <td className={td}><JournalLink id={r.journalId} no={r.journalNo} /></td>
            </tr>,
            ...lines.map((l) => (
              <tr key={`p${r.journalId}-${l.itemId}`}>
                <td className={cn(td, "pl-8")}><Link href={`/admin/orders/${encodeURIComponent(l.orderId)}`} className="hover:underline">{l.orderId}</Link></td>
                <td className={cn(td, "text-[13px] text-ink-soft")}>{l.product}{l.qty > 1 ? ` × ${l.qty}` : ""}</td>
                <td className={tdR}><Amount value={l.orderValue} /></td>
                <td className={tdR}><Amount value={l.serviceCharge} /></td>
                <td className={tdR}><Amount value={l.tcs} /></td>
                <td className={tdR}><Amount value={l.paid} /></td>
                <td className={td} />
              </tr>
            )),
          ];
        })}
      </tbody>
    </BooksTable>
  );
}
