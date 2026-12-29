import { Fragment } from "react";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import { BOOKS, money, sourceLabel } from "@/components/admin/finance/books/books-parts";

/** Does this entry move an order's money in 2202 Customer Advances - Orders? (then the page shows where it went) */
export function hasOrderTrail(j) {
  if (j.source === "razorpay_settlement" || j.source === "seller_payout" || j.source === "order_payment_discount") return true;
  return (j.lines ?? []).some((l) => l.accountCode === "2202" && l.refType === "order" && l.refId);
}

/* one row per account (an order with several items has the same accounts once per item) */
const byAccount = (lines) => {
  const m = new Map();
  for (const l of lines) if (l.amount > 0) { const x = m.get(l.code) ?? { code: l.code, name: l.name, amount: 0 }; x.amount = Math.round((x.amount + l.amount) * 100) / 100; m.set(l.code, x); }
  return [...m.values()];
};

const EntryLink = ({ e }) => <Link href={`${BOOKS}/journals/${e.id}`} className="text-[#408dfb] hover:underline">{e.journalNo}</Link>;

function Status({ t }) {
  if (Math.abs(t.balance) < 0.01) return <span className="text-[#1f9d55]">2202 balance: Nil. Everything credited for this order has been debited out.</span>;
  if (t.balance > 0) return <span className="text-ink-soft">2202 balance: {money(t.balance)} Cr. Customer advance still held (order not delivered, refunded or kept on RTO yet).</span>;
  return <span className="text-[#d6455d]">2202 balance: {money(-t.balance)} Dr. More debited than credited: a payment or COD entry is missing (for example an advance paid before books start on 1 Apr 2026).</span>;
}

function OneOrder({ o, focusId }) {
  const s = o.share;
  const discountTotal = Math.round((o.discounts ?? []).reduce((t, d) => t + (Number(d.amount) || 0), 0) * 100) / 100;
  return (
    <div className="mt-3 rounded-md border border-[#ebeaf2] text-sm">
      <div className="flex items-center justify-between gap-3 border-b border-[#f0f0f4] bg-[#fafafc] px-4 py-2.5">
        <span><span className="text-ink-soft">Order</span> <span className="font-medium text-ink">{o.orderId}</span></span>
        <span className="text-ink-soft">2202 Customer Advances: Credit {money(o.totals.in)} · Debit {money(o.totals.out)}</span>
      </div>

      {s && (
        <div className="border-b border-[#f0f0f4] px-4 py-3">
          <div className="mb-2 text-ink">This entry: <span className="font-medium">{money(s.amount)}</span> <span className="text-ink-soft">({s.percent}% of {money(o.totals.in)} credited to 2202 for the order)</span></div>
          <div className="mb-2 text-xs text-ink-soft">{s.advanceFirst
            ? "Online advance: it pays Bharat Agrolink's part first (service charge, its GST, TCS), not the seller."
            : "What is left after the online advance: Bharat Agrolink's remaining part first, then the seller."}</div>
          <table className="w-full max-w-xl">
            <tbody>
              {s.parts.map((p, i) => {
                const firstService = /^41/.test(p.code) && s.parts.findIndex((x) => /^41/.test(x.code)) === i;
                return (
                  <Fragment key={p.code}>
                    <tr className="border-t border-[#f5f5f8] first:border-0">
                      <td className="py-1.5 text-ink">{p.name} <span className="text-xs text-ink-soft">({p.code})</span></td>
                      <td className="py-1.5 text-right tabular-nums">{money(p.amount)}</td>
                    </tr>
                    {firstService && discountTotal > 0.004 && (
                      <>
                        <tr>
                          <td className="py-1 pl-4 text-[13px] text-ink-soft">Less: payment discount to customer (4105, borne by Bharat Agrolink)</td>
                          <td className="py-1 text-right text-[13px] tabular-nums text-[#b42318]">-{money(discountTotal)}</td>
                        </tr>
                        <tr>
                          <td className="py-1 pl-4 text-[13px] font-medium text-ink">Net service revenue after discount</td>
                          <td className="py-1 text-right text-[13px] font-medium tabular-nums">{money(Math.round((p.amount - discountTotal) * 100) / 100)}</td>
                        </tr>
                      </>
                    )}
                  </Fragment>
                );
              })}
              {discountTotal > 0.004 && !s.parts.some((x) => /^41/.test(x.code)) && (
                <tr className="border-t border-[#f5f5f8]">
                  <td className="py-1.5 text-[13px] text-ink-soft">Payment discount to customer <span className="text-xs">(4105, borne by Bharat Agrolink; service charge was paid from the advance)</span></td>
                  <td className="py-1.5 text-right text-[13px] tabular-nums text-[#b42318]">-{money(discountTotal)}</td>
                </tr>
              )}
              {s.pending > 0.004 && (
                <tr className="border-t border-[#f5f5f8]">
                  <td className="py-1.5 text-ink">Customer Advances - Orders <span className="text-xs text-ink-soft">(2202) · Cr balance</span></td>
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
            <th className="px-2 py-2 font-medium">Debited to</th>
            <th className="px-2 py-2 text-right font-medium">Credit (2202)</th>
            <th className="px-4 py-2 text-right font-medium">Debit (2202)</th>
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
                  {e.dir === "out" ? byAccount(e.lines).map((l) => <div key={l.code}>{l.name}: {money(l.amount)}</div>) : "—"}
                </td>
                <td className="px-2 py-2 text-right tabular-nums">{e.dir === "in" ? money(e.amount) : ""}</td>
                <td className="px-4 py-2 text-right tabular-nums">{e.dir === "out" ? money(e.amount) : ""}</td>
              </tr>
            ))}
          {(o.discounts ?? []).map((d) => (
            <tr key={`d${d.id}`} className={`border-t border-[#f5f5f8] align-top ${d.id === focusId ? "bg-[#f3f8ff]" : ""}`}>
              <td className="whitespace-nowrap px-4 py-2">{formatDate(d.date)}</td>
              <td className="px-2 py-2"><EntryLink e={d} /></td>
              <td className="px-2 py-2 text-ink-soft">Payment discount</td>
              <td className="px-2 py-2 text-[13px] text-ink-soft">
                <div>{d.note ?? "Customer payment discount"}</div>
                <div>Borne by Bharat Agrolink (4105 Marketplace Payment Discount){d.against ? `; ${d.against.code === "2202" ? "customer paid" : "courier collected"} ${money(d.amount)} less (${d.against.name})` : ""}</div>
              </td>
              <td className="px-2 py-2 text-right tabular-nums text-ink-soft" colSpan={2}>Discount {money(d.amount)}</td>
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
  if (trail?.kind === "settlement") return <SettlementTrail s={trail} />;
  if (trail?.kind === "payout") return <PayoutTrail p={trail} />;
  if (!trail?.orders?.length) return null;
  return (
    <div className="mt-8">
      <h3 className="text-[15px] font-medium text-ink">Where this money went</h3>
      <p className="text-xs text-ink-soft">Customer money is credited to 2202 Customer Advances - Orders (liability) and debited out on delivery (to seller, service revenue, GST, TCS), refund, or RTO.</p>
      {trail.orders.map((o) => <OneOrder key={o.orderId} o={o} focusId={focusId} />)}
      {trail.more > 0 && <p className="mt-2 text-xs text-ink-soft">{trail.more} more order{trail.more === 1 ? "" : "s"} in this entry: open an order&apos;s payment entry to see its path.</p>}
    </div>
  );
}

const TH = "px-2 py-2 font-medium";
const LINKED = { manual_order: "admin manual order", mobile: "payer mobile", upi_id: "payer UPI ID" };
const TYPE = { payment: "Payment", refund: "Refund", adjustment: "Adjustment", transfer: "Transfer", dispute: "Dispute" };

/** Razorpay settlement: the payments (payment id, order, fee) Razorpay paid to the bank in this credit. */
function SettlementTrail({ s }) {
  if (!s.items?.length) return null;
  const noOrder = s.items.filter((i) => i.type === "payment" && !i.orderId).length;
  return (
    <div className="mt-8">
      <h3 className="text-[15px] font-medium text-ink">Where this money came from</h3>
      <p className="text-xs text-ink-soft">Razorpay settlement {s.settlementId}{s.utr ? `, UTR ${s.utr}` : ""}: the customer payments in this bank credit. Open a payment entry to see where its order money went.</p>
      <div className="mt-3 overflow-x-auto rounded-md border border-[#ebeaf2] text-sm">
        <table className="w-full">
          <thead><tr className="text-left text-[11px] uppercase tracking-wide text-ink-soft">
            <th className="px-4 py-2 font-medium">Date</th><th className={TH}>Type</th><th className={TH}>Payment ID</th><th className={TH}>Order</th><th className={TH}>Payment entry</th>
            <th className={`${TH} text-right`}>Amount</th><th className={`${TH} text-right`}>Razorpay fee + GST</th><th className="px-4 py-2 text-right font-medium">Settled</th>
          </tr></thead>
          <tbody>
            {s.items.map((i) => (
              <tr key={i.id} className="border-t border-[#f5f5f8]">
                <td className="whitespace-nowrap px-4 py-2">{i.date ? formatDate(i.date) : "—"}</td>
                <td className="px-2 py-2 text-ink-soft">{TYPE[i.type] ?? i.type}</td>
                <td className="px-2 py-2 font-mono text-[12px]">{i.type === "payment" ? i.id : `${i.id}${i.paymentId ? ` (${i.paymentId})` : ""}`}</td>
                <td className="px-2 py-2">{i.orderId && i.linkedBy ? <>{i.orderId}<div className="text-[11px] text-ink-soft">linked by {LINKED[i.linkedBy] ?? "rule"}</div></> : i.orderId ?? <span className="text-[#d97706]">{/qr/i.test(i.description ?? "") ? "QR payment, no order linked" : "No order linked"}</span>}</td>
                <td className="px-2 py-2">{i.entry ? <EntryLink e={i.entry} /> : "—"}</td>
                <td className="px-2 py-2 text-right tabular-nums">{i.type === "payment" ? money(i.amount) : ""}</td>
                <td className="px-2 py-2 text-right tabular-nums">{i.type === "payment" ? money(i.fee) : ""}</td>
                <td className="px-4 py-2 text-right tabular-nums">{money(i.net)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr className="border-t border-[#ebeaf2] font-medium">
            <td className="px-4 py-2" colSpan={5}>Total ({s.items.length} item{s.items.length === 1 ? "" : "s"})</td>
            <td className="px-2 py-2 text-right tabular-nums">{money(s.totals.amount)}</td>
            <td className="px-2 py-2 text-right tabular-nums">{money(s.totals.fee)}</td>
            <td className="px-4 py-2 text-right tabular-nums">{money(s.totals.net)}</td>
          </tr></tfoot>
        </table>
        {noOrder > 0 && <div className="border-t border-[#ebeaf2] px-4 py-2.5 text-[13px] text-[#d97706]">{noOrder} payment{noOrder === 1 ? " has" : "s have"} no order linked (QR / UPI payments): no online payment entry was posted for {noOrder === 1 ? "it" : "them"}.</div>}
      </div>
    </div>
  );
}

/** Seller payout: the delivered order lines this transfer paid. */
function PayoutTrail({ p }) {
  if (!p.items?.length) return null;
  return (
    <div className="mt-8">
      <h3 className="text-[15px] font-medium text-ink">Orders paid in this payout</h3>
      <p className="text-xs text-ink-soft">UTR {p.utr}: the delivered order lines in this transfer to the seller (after service charge and TCS).</p>
      <div className="mt-3 overflow-x-auto rounded-md border border-[#ebeaf2] text-sm">
        <table className="w-full">
          <thead><tr className="text-left text-[11px] uppercase tracking-wide text-ink-soft">
            <th className="px-4 py-2 font-medium">Delivered</th><th className={TH}>Order</th><th className={TH}>Product</th><th className={`${TH} text-right`}>Qty</th>
            <th className={TH}>Delivery entry</th><th className={`${TH} text-right`}>Order value</th><th className="px-4 py-2 text-right font-medium">Paid to seller</th>
          </tr></thead>
          <tbody>
            {p.items.map((i, n) => (
              <tr key={`${i.orderId}-${n}`} className="border-t border-[#f5f5f8]">
                <td className="whitespace-nowrap px-4 py-2">{i.delivered ? formatDate(i.delivered) : "—"}</td>
                <td className="px-2 py-2">{i.orderId}</td>
                <td className="px-2 py-2 text-ink-soft">{i.product ?? "—"}</td>
                <td className="px-2 py-2 text-right tabular-nums">{i.qty}</td>
                <td className="px-2 py-2">{i.entry ? <EntryLink e={i.entry} /> : <span className="text-ink-soft">{i.delivered && i.delivered < "2026-04-01" ? "before books start" : "—"}</span>}</td>
                <td className="px-2 py-2 text-right tabular-nums">{money(i.gross)}</td>
                <td className="px-4 py-2 text-right tabular-nums">{money(i.paid)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr className="border-t border-[#ebeaf2] font-medium">
            <td className="px-4 py-2" colSpan={6}>Total ({p.items.length} line{p.items.length === 1 ? "" : "s"})</td>
            <td className="px-4 py-2 text-right tabular-nums">{money(p.total)}</td>
          </tr></tfoot>
        </table>
      </div>
    </div>
  );
}
