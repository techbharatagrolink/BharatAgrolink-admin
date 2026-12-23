import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ChevronDown, ChevronRight, FileText, Pencil, Plus, Printer, X } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getCustomer, getHistory, getReceipt, getReceipts } from "@/lib/services/admin/finance-sales";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS, BOOKS_PERMISSION, invoiceHref } from "@/components/admin/finance/books/books-parts";
import { SALES } from "@/components/admin/finance/sales/sales-parts";
import { VoidSalesButton } from "@/components/admin/finance/sales/sales-forms";
import { DocJournal, ReceiptPaper, inr } from "@/components/admin/finance/sales/sales-view";
import { CommentsHistory, RefundButton, SendButton } from "@/components/admin/finance/sales/sales-tools";

export const metadata = { title: "Payment Received" };

/*
 * One payment received, laid out like Zoho Books: the payments list on the left; on the right the payment number,
 * toolbar, the "matched in HDFC" bar, the payment receipt and the Journal it posted.
 */

const tool = "inline-flex h-10 items-center gap-1.5 border-r border-[#ebeaf2] px-4 text-[13px] text-ink hover:bg-[#f2f3f7]";

export default async function PaymentReceivedPage({ params, searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Payment Received" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  if (!(Number(id) > 0)) notFound();
  const sp = await searchParams;
  const [result, list] = await Promise.all([getReceipt(id, user), getReceipts({ source: sp.source, page: sp.page }, user)]);
  if (!result.ok) return (<><PageHeader title="Payment Received" /><Notice tone="warning">{result.message}</Notice></>);
  const r = result.data;
  const [history, cust] = await Promise.all([
    getHistory("sales_receipt", r.id, user),
    r.customerId ? getCustomer(r.customerId, user) : Promise.resolve(null),
  ]);
  const refunds = r.refunds ?? [];
  const refundLeft = Math.round((r.amount - refunds.reduce((t, x) => t + x.amount, 0)) * 100) / 100;
  const editable = r.source === "offline" && r.status === "active" && r.amount > 0;
  const docKey = `receipt:${r.id}`;
  const rows = list.ok ? list.data.rows : [];
  const base = `${SALES}/payments`;
  const keep = (extra = {}) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ source: sp.source, page: sp.page, ...extra })) if (v) q.set(k, String(v));
    return q.size ? `?${q}` : "";
  };
  const canVoid = r.source === "offline" && r.status === "active" && can(user, BOOKS_PERMISSION, "delete");

  return (
    <div className="-mx-3 -mt-5 flex min-h-[calc(100vh-4rem)] bg-white sm:-mx-5 lg:-mx-6">
      <aside className="hidden w-[350px] shrink-0 flex-col border-r border-[#ebeaf2] lg:flex">
        <div className="flex items-center justify-between border-b border-[#ebeaf2] px-4 py-3">
          <Link href={base} className="inline-flex items-center gap-1 text-[17px] font-medium text-ink">All Received Payments <ChevronDown className="size-4 text-[#408dfb]" /></Link>
          {can(user, BOOKS_PERMISSION, "add") && <Link href={`${base}/new`} title="Record payment" className="inline-flex size-8 items-center justify-center rounded-md bg-[#408dfb] text-white hover:bg-[#2f7ae5]"><Plus className="size-4" /></Link>}
        </div>
        <ul className="flex-1 overflow-y-auto">
          {rows.map((x) => (
            <li key={x.id}>
              <Link href={`${base}/${x.id}${keep()}`} className={cn("block border-b border-[#f0f0f4] px-4 py-3 hover:bg-[#f7f9fc]", String(x.id) === String(r.id) && "bg-[#eef1f8]")}>
                <div className="flex justify-between gap-2 text-[14px] text-ink"><span className="truncate">{x.customer}</span><span className="tabular-nums">{inr(x.amount)}</span></div>
                <div className="mt-1 text-[13px] text-[#6c718a]">{x.id} · {formatDate(x.date)}</div>
                <div className="mt-1 flex gap-2 text-[12px]"><span className="font-medium text-[#1f9d55]">PAID</span><span className="text-ink-soft">{x.mode ?? ""}</span></div>
              </Link>
            </li>
          ))}
          {rows.length === 0 && <li className="px-4 py-6 text-sm text-ink-muted">No payments.</li>}
        </ul>
        {list.ok && list.data.total > list.data.limit && (
          <div className="flex justify-between border-t border-[#ebeaf2] px-4 py-2 text-xs">
            {list.data.page > 1 ? <Link href={`${base}/${r.id}${keep({ page: list.data.page - 1 })}`} className="text-[#408dfb]">‹ Previous</Link> : <span />}
            <span className="text-ink-soft">{list.data.total} payments</span>
            {list.data.page * list.data.limit < list.data.total ? <Link href={`${base}/${r.id}${keep({ page: list.data.page + 1 })}`} className="text-[#408dfb]">Next ›</Link> : <span />}
          </div>
        )}
      </aside>

      <section className="min-w-0 flex-1 bg-white">
        <div className="flex items-center justify-between border-b border-[#ebeaf2] px-6 py-3">
          <h1 className="text-[20px] font-medium text-ink">{r.id}</h1>
          <Link href={base} title="Close" className="text-[#d6475d]"><X className="size-5" /></Link>
        </div>
        <div className="flex flex-wrap items-center border-b border-[#ebeaf2] bg-[#f9f9fb]">
          {editable && can(user, BOOKS_PERMISSION, "edit") && <Link href={`${base}/${r.id}/edit`} className={tool}><Pencil className="size-3.5" />Edit</Link>}
          {r.status === "active" && (
            <details className="relative border-r border-[#ebeaf2]">
              <summary className={cn(tool, "cursor-pointer list-none border-r-0")}><Printer className="size-3.5" />PDF/Print <ChevronDown className="size-3.5" /></summary>
              <div className="absolute left-0 z-40 mt-1 w-44 rounded-md border border-line bg-white py-1 shadow-lg">
                <a href={invoiceHref({ docKey })} target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">View PDF</a>
                <a href={invoiceHref({ docKey }, true)} target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">Download / Print</a>
              </div>
            </details>
          )}
          {r.status === "active" && can(user, BOOKS_PERMISSION, "add") && <SendButton kind="sales_receipt" id={r.id} no={`Payment ${r.id}`} to={cust?.ok ? cust.data.email : ""} />}
          {r.status === "active" && r.amount > 0 && r.depositCode && can(user, BOOKS_PERMISSION, "add") && <RefundButton id={r.id} max={refundLeft} depositCode={r.depositCode} />}
          {r.doc && <Link href={`${SALES}/invoices/${r.doc.id}`} className={tool}><FileText className="size-3.5" />Invoice {r.doc.no}</Link>}
          {r.journal && <Link href={`${BOOKS}/journals/${r.journal.id}`} className={tool}>Journal {r.journal.no}</Link>}
          {canVoid && <span className="px-3"><VoidSalesButton kind="receipt" id={r.id} /></span>}
        </div>

        <div className="px-6 py-4">
          {r.status === "void" && <Notice tone="warning" className="mb-3">This payment is void; its entry was reversed.</Notice>}
          {r.bankMatch && (
            <div className="mb-4 flex flex-wrap items-center gap-1.5 rounded bg-[#fdf3e7] px-4 py-3 text-[13px] text-ink">
              <AlertTriangle className="size-4 text-[#e88d14]" />
              This transaction is matched in <Link href={`${BOOKS}/banking/${r.bankMatch.accountCode}?line=${r.bankMatch.lineId}`} className="text-[#408dfb] hover:underline">{r.bankMatch.accountName ?? r.bankMatch.accountCode}</Link>
              <span className="text-ink-soft">({formatDate(r.bankMatch.date)} · {r.bankMatch.description})</span>
              <Link href={`${BOOKS}/banking/${r.bankMatch.accountCode}?line=${r.bankMatch.lineId}`} className="inline-flex items-center text-[#408dfb] hover:underline">View statement line <ChevronRight className="size-3.5" /></Link>
            </div>
          )}
          {!r.bankMatch && r.depositCode && r.status === "active" && (
            <div className="mb-4 rounded bg-[#f2f3f7] px-4 py-3 text-[13px] text-ink-soft">Not matched to a bank statement line yet ({r.depositName ?? r.depositCode}).</div>
          )}
          {r.source === "payout" && (
            <div className="mb-4 rounded bg-[#eaf2fe] px-4 py-3 text-[13px] text-ink">Deducted from the seller payout: no money came into a bank, so this payment posts no entry of its own; the payout entry carries it.</div>
          )}
          <ReceiptPaper r={r} />
          {refunds.length > 0 && (
            <div className="mt-5 max-w-3xl">
              <h3 className="mb-2 text-[15px] font-medium text-ink">Refund History</h3>
              <table className="w-full text-[13px]">
                <thead className="border-y border-[#ebeaf2] bg-[#f9f9fb] text-[11px] uppercase tracking-[0.04em] text-[#6c718a]"><tr><th className="px-3 py-2 text-left">Date</th><th className="px-3 py-2 text-left">Payment Mode</th><th className="px-3 py-2 text-left">Reference#</th><th className="px-3 py-2 text-right">Amount Refunded</th></tr></thead>
                <tbody>
                  {refunds.map((x) => (
                    <tr key={x.id} className="border-b border-[#f0f0f4]">
                      <td className="px-3 py-2"><Link href={`${base}/${x.id}`} className="text-[#408dfb] hover:underline">{formatDate(x.date)}</Link></td>
                      <td className="px-3 py-2">{x.mode ?? ""}</td>
                      <td className="px-3 py-2">{x.reference ?? ""}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{inr(x.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <DocJournal kind="Customer Payment" date={r.journalDate ?? r.date} lines={r.journalLines} journal={r.journal}
          empty={r.source === "payout" ? "No journal of its own: the service charge was deducted in the seller payout entry." : "No entry posted for this payment."} />
        <div className="border-t border-[#ebeaf2] px-6 py-5">
          <h3 className="mb-3 text-[15px] font-medium text-ink">Comments &amp; History</h3>
          <CommentsHistory kind="sales_receipt" id={r.id} events={history.ok ? history.data : []} />
        </div>
      </section>
    </div>
  );
}
