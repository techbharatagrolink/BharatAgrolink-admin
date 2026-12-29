import Link from "next/link";
import { ArrowDown, ArrowLeft, CalendarDays, Download, ExternalLink, FileText, History, MapPin, ReceiptText } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { getJournalTransaction } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS, BOOKS_PERMISSION, invoiceHref, money } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "Transaction Details" };

/*
 * Transaction Details of one ledger entry (ledger rows' document icon), laid out like Delhivery One's transaction
 * page: number, type and date on top; the amount, order, AWB and notes; the lines and taxes; delivery details;
 * and on the right every entry of the same order as a timeline. "Export to Excel" downloads the full report
 * (with links to the original invoice files we received).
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
    <div>
      <div className="text-[13px] font-medium text-[#374151]">{label}</div>
      <div className="mt-0.5 text-[14px] text-ink">{children || "—"}</div>
    </div>
  );
}

const summary = (lines) => {
  const dr = lines.find((l) => l.debit > 0);
  const cr = lines.find((l) => l.credit > 0);
  return [dr?.name, cr?.name].filter(Boolean).join(" → ");
};

export default async function TransactionPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Transaction Details" /><PermissionDenied module="Books" /></>);
  const { id } = await params;
  const result = await getJournalTransaction(id, user);
  if (!result.ok) return (<><PageHeader title="Transaction Details" /><Notice tone="warning">{result.message}</Notice></>);
  const d = result.data;
  const j = d.journal;
  const o = d.order;
  const timeline = [{ ...j, lines: d.lines, current: true }, ...d.related].sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.id - a.id);
  const dr = d.lines.reduce((s, l) => s + l.debit, 0);
  const cr = d.lines.reduce((s, l) => s + l.credit, 0);

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-6">
      <div className="mb-6 flex items-center gap-3">
        <Link href={`${BOOKS}/journals/${j.id}`} className="flex size-10 items-center justify-center rounded-lg border border-[#e5e7eb] bg-white text-ink hover:bg-[#f2f3f7]" title="Open the journal"><ArrowLeft className="size-4" /></Link>
        <span className="text-[16px] font-semibold text-ink">Transaction Details</span>
      </div>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-lg bg-[#3b4a6b] text-white"><ReceiptText className="size-[18px]" /></span>
            <h1 className="text-[26px] font-bold text-ink">{j.journalNo}</h1>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className={cn("rounded-full px-3 py-1 text-[12px] font-semibold", tone(j.source))}>{j.type}</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f2f3f7] px-3 py-1 text-[12px] font-medium text-[#374151]"><CalendarDays className="size-3.5" />Transaction Date: {formatDate(j.date)}</span>
            {j.cancelled && <span className="rounded-full bg-[#fdecee] px-3 py-1 text-[12px] font-semibold text-[#d6455d]">Reversed / void</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`${BOOKS}/transactions/${j.id}/excel`} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#e5e7eb] bg-white px-4 text-[13px] font-medium text-ink hover:bg-[#f2f3f7]"><Download className="size-4" />Export to Excel</a>
          {d.originals.map((f) => (
            <a key={f.key} href={invoiceHref({ docKey: f.key })} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#e5e7eb] bg-white px-4 text-[13px] font-medium text-ink hover:bg-[#f2f3f7]"><FileText className="size-4" />Original invoice</a>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_330px]">
        <div className="space-y-6">
          <section className={card}>
            <CardHead icon={ReceiptText}>Amount Details</CardHead>
            <div className="rounded-lg bg-[#f7f8fa] p-6">
              <div className="text-center">
                <div className="text-[15px] text-[#374151]">Entry Amount</div>
                <div className="mt-1 text-[32px] font-bold tabular-nums text-ink">₹ {money(j.total)}</div>
              </div>
              <div className="mt-6 grid gap-5 sm:grid-cols-3">
                <Field label="Order ID">{o?.orderId ? <Link href={`/admin/orders/${encodeURIComponent(o.orderId)}`} className={cn(blue, "inline-flex items-center gap-1")}>{o.orderId}<ExternalLink className="size-3.5" /></Link> : j.reference}</Field>
                <Field label="AWB Number">{o?.awb}</Field>
                <Field label="Courier / Payment">{[o?.courier, o?.paymentMode ? String(o.paymentMode).toUpperCase() : null].filter(Boolean).join(" · ")}</Field>
                <div className="sm:col-span-3"><Field label="Notes">{j.narration}</Field></div>
              </div>
            </div>

            <table className="mt-5 w-full table-fixed border-collapse text-[13px]">
              <colgroup><col /><col className="w-[30%]" /><col className="w-[110px]" /><col className="w-[110px]" /></colgroup>
              <thead><tr className="border-y border-[#e5e7eb] bg-[#f9fafb] text-left text-[11px] uppercase tracking-wide text-[#6b7280]">
                <th className="px-3 py-2 font-semibold">Account</th><th className="px-3 py-2 font-semibold">Party / Order</th><th className="px-3 py-2 text-right font-semibold">Debit</th><th className="px-3 py-2 text-right font-semibold">Credit</th>
              </tr></thead>
              <tbody>
                {d.lines.map((l, i) => (
                  <tr key={i} className="border-b border-[#f0f0f4] align-top">
                    <td className="px-3 py-2.5"><span className="text-[#6b7280]">{l.code}</span> {l.name}{l.description && <div className="text-[12px] text-[#6b7280]">{l.description}</div>}</td>
                    <td className="px-3 py-2.5 text-[#374151]">{l.party ?? "—"}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{l.debit ? money(l.debit) : ""}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{l.credit ? money(l.credit) : ""}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="font-semibold"><td colSpan={2} className="px-3 py-2.5 text-right">Total</td><td className="px-3 py-2.5 text-right tabular-nums">{money(dr)}</td><td className="px-3 py-2.5 text-right tabular-nums">{money(cr)}</td></tr></tfoot>
            </table>

            {d.taxes.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {d.taxes.map((t, i) => (
                  <span key={i} className="rounded-full bg-[#fff4e5] px-3 py-1 text-[12px] font-medium text-[#b45309]">{t.name}: ₹ {money(t.debit || t.credit)}</span>
                ))}
              </div>
            )}
          </section>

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
              <Link href={`/admin/orders/${encodeURIComponent(o.orderId)}`} className={cn(blue, "inline-flex items-center gap-1")}>{o.orderId}<ExternalLink className="size-3.5" /></Link>
            </div>
          )}
          <div>
            {timeline.map((t, i) => (
              <div key={t.id}>
                {i > 0 && <div className="flex justify-center py-1 text-[#9ca3af]"><ArrowDown className="size-4" /></div>}
                <Link href={`${BOOKS}/transactions/${t.id}`} className={cn("block rounded-lg border p-3 hover:bg-[#f9fafb]", t.current ? "border-[#4f6bed] ring-1 ring-[#4f6bed]" : "border-[#e5e7eb]")}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[13px] font-semibold text-ink">{t.journalNo}</span>
                    <span className="text-[13px] font-semibold tabular-nums text-ink">₹ {money(t.total)}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className={cn("rounded px-2 py-0.5 text-[11px] font-semibold", tone(t.source))}>{t.type}</span>
                    <span className="text-[12px] text-[#6b7280]">{formatDate(t.date)}</span>
                  </div>
                  {summary(t.lines) && <div className="mt-2 border-t border-[#f0f0f4] pt-2 text-[12px] text-[#4b5563]">{summary(t.lines)}</div>}
                </Link>
              </div>
            ))}
          </div>
          {d.more && <p className="mt-3 text-[12px] text-[#6b7280]">More entries exist; open the order or the account ledger for all of them.</p>}
        </aside>
      </div>
    </div>
  );
}
