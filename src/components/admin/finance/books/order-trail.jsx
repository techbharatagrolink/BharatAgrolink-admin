import Link from "next/link";
import { formatDate } from "@/lib/format";
import { BOOKS, money, sourceLabel } from "@/components/admin/finance/books/books-parts";

/** Does this entry move an order's money in 2202 Customer Advances - Orders? (then the page shows where it went) */
export function hasOrderTrail(j) {
  return (j.lines ?? []).some((l) => l.accountCode === "2202" && l.refType === "order" && l.refId);
}

const EntryLink = ({ e }) => <Link href={`${BOOKS}/journals/${e.id}`} className="text-[#408dfb] hover:underline">{e.journalNo}</Link>;

function Status({ t }) {
  if (Math.abs(t.balance) < 0.01) return <span className="text-[#1f9d55]">Settled: everything received for this order has been split or refunded.</span>;
  if (t.balance > 0) return <span className="text-ink-soft">{money(t.balance)} is still a customer advance (the order is not delivered, refunded or kept yet).</span>;
  return <span className="text-[#d6455d]">{money(-t.balance)} more was split than received: a payment or COD entry is missing for this order.</span>;
}

function OneOrder({ o, focusId }) {
  const s = o.share;
  return (
    <div className="mt-3 rounded-md border border-[#ebeaf2] text-sm">
      <div className="flex items-center justify-between gap-3 border-b border-[#f0f0f4] bg-[#fafafc] px-4 py-2.5">
        <span><span className="text-ink-soft">Order</span> <span className="font-medium text-ink">{o.orderId}</span></span>
        <span className="text-ink-soft">Received {money(o.totals.in)} · Split / refunded {money(o.totals.out)}</span>
      </div>

      {s && (
        <div className="border-b border-[#f0f0f4] px-4 py-3">
          <div className="mb-2 text-ink">This entry: <span className="font-medium">{money(s.amount)}</span> <span className="text-ink-soft">({s.percent}% of {money(o.totals.in)} received for the order)</span></div>
          <table className="w-full max-w-xl">
            <tbody>
              {s.parts.map((p) => (
                <tr key={p.code} className="border-t border-[#f5f5f8] first:border-0">
                  <td className="py-1.5 text-ink">{p.name} <span className="text-xs text-ink-soft">({p.code})</span></td>
                  <td className="py-1.5 text-right tabular-nums">{money(p.amount)}</td>
                </tr>
              ))}
              {s.pending > 0.004 && (
                <tr className="border-t border-[#f5f5f8]">
                  <td className="py-1.5 text-ink-soft">Still customer advance (2202)</td>
                  <td className="py-1.5 text-right tabular-nums">{money(s.pending)}</td>
                </tr>
              )}
              <tr className="border-t border-[#ebeaf2] font-medium">
                <td className="py-1.5">Total</td>
                <td className="py-1.5 text-right tabular-nums">{money(s.amount)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <table className="w-full">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wide text-ink-soft">
            <th className="px-4 py-2 font-medium">Date</th>
            <th className="px-2 py-2 font-medium">Entry</th>
            <th className="px-2 py-2 font-medium">Type</th>
            <th className="px-2 py-2 font-medium">Split to</th>
            <th className="px-2 py-2 text-right font-medium">Received</th>
            <th className="px-4 py-2 text-right font-medium">Split / refunded</th>
          </tr>
        </thead>
        <tbody>
          {[...o.moneyIn.map((e) => ({ ...e, dir: "in" })), ...o.moneyOut.map((e) => ({ ...e, dir: "out" }))]
            .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
            .map((e) => (
              <tr key={e.id} className={`border-t border-[#f5f5f8] align-top ${e.id === focusId ? "bg-[#f3f8ff]" : ""}`}>
                <td className="whitespace-nowrap px-4 py-2">{formatDate(e.date)}</td>
                <td className="px-2 py-2"><EntryLink e={e} /></td>
                <td className="px-2 py-2 text-ink-soft">{sourceLabel(e.source)}</td>
                <td className="px-2 py-2 text-[13px] text-ink-soft">
                  {e.dir === "out" ? e.lines.filter((l) => l.amount > 0).map((l) => <div key={l.code}>{l.name}: {money(l.amount)}</div>) : "—"}
                </td>
                <td className="px-2 py-2 text-right tabular-nums">{e.dir === "in" ? money(e.amount) : ""}</td>
                <td className="px-4 py-2 text-right tabular-nums">{e.dir === "out" ? money(e.amount) : ""}</td>
              </tr>
            ))}
        </tbody>
      </table>
      <div className="border-t border-[#ebeaf2] px-4 py-2.5 text-[13px]"><Status t={o.totals} /></div>
    </div>
  );
}

/** "Where this money went": the order's money in and out of 2202, and this entry's share of each split. */
export function OrderTrail({ trail, focusId }) {
  if (!trail?.orders?.length) return null;
  return (
    <div className="mt-8">
      <h3 className="text-[15px] font-medium text-ink">Where this money went</h3>
      <p className="text-xs text-ink-soft">Customer money stays in 2202 Customer Advances - Orders until the order is delivered (then split to seller, service, GST, TCS), refunded, or kept on RTO.</p>
      {trail.orders.map((o) => <OneOrder key={o.orderId} o={o} focusId={focusId} />)}
      {trail.more > 0 && <p className="mt-2 text-xs text-ink-soft">{trail.more} more order{trail.more === 1 ? "" : "s"} in this entry: open an order&apos;s payment entry to see its path.</p>}
    </div>
  );
}
