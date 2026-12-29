import Link from "next/link";
import { ArrowDown, ArrowLeft, CalendarDays, Download, ExternalLink, FileText, History, MapPin, ReceiptText, Wallet } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { getJournalTransaction } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS, BOOKS_PERMISSION, invoiceHref, money } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "Transaction Details" };

/*
 * Transaction Details (ledger rows' document icon), laid out like Delhivery One's transaction page and about the
 * money itself, not the journal: the transaction's own id (payment id, AWB, UTR...), the amount with Money in /
 * Money out, what it was made of in plain words, the order and delivery, and every transaction of the same order
 * as a timeline. "Export Report (Excel)" downloads the full Transaction Report; the timeline runs oldest first.
 */

const TONE = {
  order_payment: "bg-[#e9f7ef] text-[#1f9d55]", order_courier: "bg-[#eaf2fe] text-[#2563eb]", order_delivery: "bg-[#f3e8ff] text-[#7c3aed]",
  order_payment_discount: "bg-[#fff4e5] text-[#b45309]", order_refund: "bg-[#fdecee] text-[#d6455d]", order_cancel: "bg-[#fdecee] text-[#d6455d]",
  order_advance_kept: "bg-[#fff4e5] text-[#b45309]", order_rto_freight: "bg-[#fdecee] text-[#d6455d]", seller_payout: "bg-[#e9f7ef] text-[#1f9d55]",
  bank: "bg-[#eef2f7] text-[#334155]", razorpay_settlement: "bg-[#eaf2fe] text-[#2563eb]",
};
const tone = (source) => TONE[source] ?? "bg-[#f2f3f7] text-[#4b5563]";
const card = "rounded-xl border border-[#e5e7eb] bg-white p-5";
const blue = "text-[#4f6bed] hover:underline";
const signed = (v) => (v.direction === "in" ? "+ " : v.direction === "out" ? "- " : "") + `₹ ${money(v.amount)}`;
const dirTone = (v) => (v.direction === "in" ? "text-[#1f9d55]" : v.direction === "out" ? "text-[#d6455d]" : "text-ink");

function CardHead({ icon: Icon, children }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className="flex size-9 items-center justify-center rounded-lg bg-[#f2f3f7] text-[#4b5563]"><Icon className="size-[18px]" /></span>
      <h2 className="text-[17px] font-semibold text-ink">{children}</h2>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div className="min-w-0">
      <div className="text-[13px] font-medium text-[#374151]">{label}</div>
      <div className="mt-0.5 break-words text-[14px] text-ink">{children || "—"}</div>
    </div>
  );
}

const OrderLink = ({ id }) => <Link href={`/admin/orders/${encodeURIComponent(id)}`} className={cn(blue, "inline-flex items-center gap-1")}>{id}<ExternalLink className="size-3.5" /></Link>;

export default async function TransactionPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Transaction Details" /><PermissionDenied module="Books" /></>);
  const { id } = await params;
  const result = await getJournalTransaction(id, user);
  if (!result.ok) return (<><PageHeader title="Transaction Details" /><Notice tone="warning">{result.message}</Notice></>);
  const d = result.data;
  const j = d.journal;
  const v = j.view;
  const o = d.order;
  const timeline = [{ ...j, current: true }, ...d.related].sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.id - b.id);
  const sumOf = (f) => Math.round(timeline.filter(f).reduce((s, t) => s + t.view.amount, 0) * 100) / 100;
  const received = sumOf((t) => t.view.direction === "in" && ["order_payment", "order_courier"].includes(t.source));
  const discount = sumOf((t) => t.source === "order_payment_discount");
  const splitOut = sumOf((t) => t.view.direction === "out" && ["order_delivery", "order_refund", "order_advance_kept", "order_cancel"].includes(t.source));
  const partsTotal = Math.round(v.parts.reduce((s, p) => s + p.amount, 0) * 100) / 100;

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-6">
      <div className="mb-6 flex items-center gap-3">
        <Link href={o?.orderId ? `/admin/orders/${encodeURIComponent(o.orderId)}` : `${BOOKS}/general-ledger`} className="flex size-10 items-center justify-center rounded-lg border border-[#e5e7eb] bg-white text-ink hover:bg-[#f2f3f7]" title="Back"><ArrowLeft className="size-4" /></Link>
        <span className="text-[16px] font-semibold text-ink">Transaction Details</span>
      </div>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[12px] font-medium uppercase tracking-wide text-[#6b7280]">{v.idLabel}</div>
          <div className="mt-1 flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-lg bg-[#3b4a6b] text-white"><ReceiptText className="size-[18px]" /></span>
            <h1 className="break-all text-[24px] font-bold text-ink">{v.id ?? o?.orderId ?? j.type}</h1>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className={cn("rounded-full px-3 py-1 text-[12px] font-semibold", tone(j.source))}>{j.type}</span>
            {v.direction && <span className={cn("rounded-full px-3 py-1 text-[12px] font-semibold", v.direction === "in" ? "bg-[#e9f7ef] text-[#1f9d55]" : "bg-[#fdecee] text-[#d6455d]")}>{v.direction === "in" ? "Money in" : "Money out"}</span>}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f2f3f7] px-3 py-1 text-[12px] font-medium text-[#374151]"><CalendarDays className="size-3.5" />Transaction Date: {formatDate(j.date)}</span>
            {j.cancelled && <span className="rounded-full bg-[#fdecee] px-3 py-1 text-[12px] font-semibold text-[#d6455d]">Reversed</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`${BOOKS}/transactions/${j.id}/excel`} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#e5e7eb] bg-white px-4 text-[13px] font-medium text-ink hover:bg-[#f2f3f7]"><Download className="size-4" />Export Report (Excel)</a>
          {d.originals.map((f) => (
            <a key={f.key} href={invoiceHref({ docKey: f.key })} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#e5e7eb] bg-white px-4 text-[13px] font-medium text-ink hover:bg-[#f2f3f7]"><FileText className="size-4" />Original invoice</a>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className={card}>
            <CardHead icon={ReceiptText}>Transaction Details</CardHead>
            <div className="rounded-lg bg-[#f7f8fa] p-6">
              <div className="text-center">
                <div className="text-[15px] text-[#374151]">{v.headline ?? "Amount"}</div>
                <div className={cn("mt-1 text-[32px] font-bold tabular-nums", dirTone(v))}>{signed(v)}</div>
              </div>
              <div className="mt-6 grid gap-5 sm:grid-cols-3">
                <Field label="Order ID">{o?.orderId ? <OrderLink id={o.orderId} /> : null}</Field>
                <Field label={v.idLabel}>{v.id}</Field>
                {o?.awb && v.idLabel !== "AWB Number" && <Field label="AWB Number">{o.awb}</Field>}
                {o?.courier && <Field label="Courier">{o.courier}</Field>}
                {o?.paymentMode && <Field label="Order payment">{String(o.paymentMode).toUpperCase()}</Field>}
                {v.facts.map((f) => <Field key={f.label} label={f.label}>{f.value}</Field>)}
                <div className="sm:col-span-3"><Field label="Notes">{j.narration}</Field></div>
              </div>
            </div>
          </section>

          {v.parts.length > 0 && (
            <section className={card}>
              <CardHead icon={Wallet}>{v.direction === "in" ? "Where this money went" : v.direction === "out" ? "Paid out to" : "Made of"}</CardHead>
              <ul className="divide-y divide-[#f0f0f4]">
                {v.parts.map((p, i) => (
                  <li key={i} className="flex items-center justify-between gap-4 py-2.5 text-[14px]">
                    <span><span className="text-ink">{p.label}</span><span className="ml-2 text-[12px] text-[#9ca3af]">{p.account}</span></span>
                    <span className="tabular-nums text-ink">₹ {money(p.amount)}</span>
                  </li>
                ))}
                <li className="flex items-center justify-between gap-4 py-2.5 text-[14px] font-semibold"><span>Total</span><span className="tabular-nums">₹ {money(partsTotal)}</span></li>
              </ul>
            </section>
          )}

          {o && (
            <section className={card}>
              <CardHead icon={MapPin}>Delivery Details</CardHead>
              <ol className="relative ml-2 border-l-2 border-dashed border-[#d1d5db] pl-6">
                <li className="relative pb-6">
                  <span className="absolute -left-[33px] top-0.5 size-3.5 rounded-full border-2 border-[#f59e0b] bg-white" />
                  <div className="text-[14px] font-semibold text-ink">Pickup (Seller)</div>
                  <div className="text-[14px] text-[#374151]">{o.sellers.length ? o.sellers.join(", ") : "—"}</div>
                </li>
                <li className="relative">
                  <span className="absolute -left-[33px] top-0.5 size-3.5 border-2 border-[#1f9d55] bg-white" />
                  <div className="text-[14px] font-semibold text-ink">Delivery Address</div>
                  <div className="text-[14px] text-[#374151]">{o.customer ?? "—"}</div>
                  {o.address && <div className="text-[14px] text-[#374151]">{o.address}</div>}
                  {o.phone && <div className="mt-1 text-[14px] text-[#374151]">{o.phone}</div>}
                  {o.orderedAt && <div className="mt-1 text-[12px] text-[#6b7280]">Ordered on {formatDate(o.orderedAt)}</div>}
                </li>
              </ol>
            </section>
          )}
        </div>

        <aside className={cn(card, "h-fit")}>
          <CardHead icon={History}>{o ? "Order Transactions" : "Related Transactions"}</CardHead>
          {o?.orderId && (
            <div className="mb-4 flex items-center justify-between border-b border-[#e5e7eb] pb-3 text-[14px]">
              <span className="font-medium text-ink">Order ID</span>
              <OrderLink id={o.orderId} />
            </div>
          )}
          {o && (
            <dl className="mb-4 space-y-1.5 rounded-lg bg-[#f7f8fa] p-3 text-[13px]">
              <div className="flex justify-between"><dt className="text-[#4b5563]">Received from customer</dt><dd className="tabular-nums text-[#1f9d55]">+ ₹ {money(received)}</dd></div>
              <div className="flex justify-between"><dt className="text-[#4b5563]">Payment discount (Bharat Agrolink)</dt><dd className="tabular-nums text-[#b45309]">{discount ? `₹ ${money(discount)}` : "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-[#4b5563]">Delivered / refunded / kept</dt><dd className="tabular-nums text-[#d6455d]">- ₹ {money(splitOut)}</dd></div>
            </dl>
          )}
          {timeline.map((t, i) => (
            <div key={t.id}>
              {i > 0 && <div className="flex justify-center py-1 text-[#9ca3af]"><ArrowDown className="size-4" /></div>}
              <Link href={`${BOOKS}/transactions/${t.id}`} className={cn("block rounded-lg border p-3 hover:bg-[#f9fafb]", t.current ? "border-[#4f6bed] ring-1 ring-[#4f6bed]" : "border-[#e5e7eb]")}>
                <div className="flex items-start justify-between gap-2">
                  <span className="break-all text-[13px] font-semibold text-ink">{t.view.id ?? t.type}</span>
                  <span className={cn("shrink-0 text-[13px] font-semibold tabular-nums", dirTone(t.view))}>{signed(t.view)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className={cn("rounded px-2 py-0.5 text-[11px] font-semibold", tone(t.source))}>{t.type}</span>
                  <span className="text-[12px] text-[#6b7280]">{formatDate(t.date)}</span>
                </div>
                {t.view.headline && <div className="mt-2 border-t border-[#f0f0f4] pt-2 text-[12px] text-[#4b5563]">{t.view.headline}</div>}
              </Link>
            </div>
          ))}
          {d.more && <p className="mt-3 text-[12px] text-[#6b7280]">More transactions exist; open the order for all of them.</p>}
        </aside>
      </div>
    </div>
  );
}
