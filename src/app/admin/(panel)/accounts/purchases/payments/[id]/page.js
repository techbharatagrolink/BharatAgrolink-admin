import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ChevronDown, ChevronRight, Mail, Pencil, Plus, Printer, X } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getPurchaseHistory, getPurchaseMeta, getVendorPayment, getVendorPayments } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS, BOOKS_PERMISSION, invoiceHref } from "@/components/admin/finance/books/books-parts";
import { HistoryList, PURCHASES } from "@/components/admin/finance/purchases/purchase-parts";
import { VoidButton } from "@/components/admin/finance/purchases/purchase-forms";
import { PaymentMadePaper } from "@/components/admin/finance/purchases/payment-made-view";
import { RecordAttachments } from "@/components/admin/finance/record-attachments";
import { getAttachments } from "@/lib/services/admin/finance-banking";
import { DocJournal, inr } from "@/components/admin/finance/sales/sales-view";

export const metadata = { title: "Payment Made" };

/*
 * One payment made, laid out like Zoho Books: the payments list on the left; on the right the payment number,
 * toolbar (Edit, Send Email, PDF/Print, More), the "matched in" bar, the PAYMENTS MADE sheet, and the Journal it posted.
 */

const tool = "inline-flex h-10 items-center gap-1.5 border-r border-[#ebeaf2] px-4 text-[13px] text-ink hover:bg-[#f2f3f7]";

export default async function PaymentMadePage({ params, searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Payment Made" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  if (!(Number(id) > 0)) notFound();
  const sp = await searchParams;
  const [result, list, history, meta, files] = await Promise.all([
    getVendorPayment(id, user), getVendorPayments({ page: sp.page }, user), getPurchaseHistory("vendor_payment", id, user), getPurchaseMeta(user),
    getAttachments("vendor_payment", id, user),
  ]);
  if (!result.ok) return (<><PageHeader title="Payment Made" /><Notice tone="warning">{result.message}</Notice></>);
  const p = result.data;
  const live = p.status !== "void";
  const rows = list.ok ? list.data.rows : [];
  const base = `${PURCHASES}/payments`;
  const pageQ = (n) => (n > 1 ? `?page=${n}` : "");
  const state = (meta.ok ? meta.data.states ?? [] : []).find((s) => s.code === p.placeOfSupply);
  const placeOfSupply = p.placeOfSupply ? (state ? `${state.name} (${state.code})` : p.placeOfSupply) : null;
  const mail = p.vendorEmail
    ? `mailto:${p.vendorEmail}?subject=${encodeURIComponent(`Payment ${p.paymentNo} from Bharat Agrolink`)}&body=${encodeURIComponent(`Dear ${p.vendorName},\n\nWe have paid ${inr(p.amount)} on ${formatDate(p.date)}${p.reference ? ` (reference ${p.reference})` : ""}.\n\nRegards,\nBharat Agrolink`)}`
    : null;

  return (
    <div className="-mx-3 -mt-5 flex min-h-[calc(100vh-4rem)] bg-white sm:-mx-5 lg:-mx-6">
      <aside className="hidden w-[350px] shrink-0 flex-col border-r border-[#ebeaf2] lg:flex">
        <div className="flex items-center justify-between border-b border-[#ebeaf2] px-4 py-3">
          <Link href={base} className="inline-flex items-center gap-1 text-[17px] font-medium text-ink">All Payments <ChevronDown className="size-4 text-[#408dfb]" /></Link>
          {can(user, BOOKS_PERMISSION, "add") && <Link href={`${base}/new`} title="Record payment" className="inline-flex size-8 items-center justify-center rounded-md bg-[#408dfb] text-white hover:bg-[#2f7ae5]"><Plus className="size-4" /></Link>}
        </div>
        <ul className="flex-1 overflow-y-auto">
          {rows.map((x) => (
            <li key={x.id}>
              <Link href={`${base}/${x.id}${pageQ(list.data.page)}`} className={cn("block border-b border-[#f0f0f4] px-4 py-3 hover:bg-[#f7f9fc]", String(x.id) === String(p.id) && "bg-[#eef1f8]")}>
                <div className="flex justify-between gap-2 text-[14px] text-ink"><span className="truncate">{x.vendorName}</span><span className="tabular-nums">{inr(x.amount)}</span></div>
                <div className="mt-1 text-[13px] text-[#6c718a]">{x.paymentNo} · {formatDate(x.date)}</div>
                <div className="mt-1 flex gap-2 text-[12px]">
                  {x.status === "void" ? <span className="font-medium text-[#6c718a]">VOID</span> : <span className="font-medium text-[#1f9d55]">PAID</span>}
                  <span className="text-ink-soft">{x.mode ?? ""}</span>
                </div>
              </Link>
            </li>
          ))}
          {rows.length === 0 && <li className="px-4 py-6 text-sm text-ink-muted">No payments.</li>}
        </ul>
        {list.ok && list.data.total > list.data.limit && (
          <div className="flex justify-between border-t border-[#ebeaf2] px-4 py-2 text-xs">
            {list.data.page > 1 ? <Link href={`${base}/${p.id}${pageQ(list.data.page - 1)}`} className="text-[#408dfb]">‹ Previous</Link> : <span />}
            <span className="text-ink-soft">{list.data.total} payments</span>
            {list.data.page * list.data.limit < list.data.total ? <Link href={`${base}/${p.id}${pageQ(list.data.page + 1)}`} className="text-[#408dfb]">Next ›</Link> : <span />}
          </div>
        )}
      </aside>

      <section className="min-w-0 flex-1 bg-white">
        <div className="flex items-center justify-between border-b border-[#ebeaf2] px-6 py-3">
          <h1 className="text-[20px] font-medium text-ink">{p.paymentNo}</h1>
          <Link href={base} title="Close" className="text-[#d6475d]"><X className="size-5" /></Link>
        </div>
        <div className="flex flex-wrap items-center border-b border-[#ebeaf2] bg-[#f9f9fb]">
          {live && can(user, BOOKS_PERMISSION, "edit") && <Link href={`${base}/${p.id}/edit`} className={tool}><Pencil className="size-3.5" />Edit</Link>}
          {live && (mail
            ? <a href={mail} className={tool}><Mail className="size-3.5" />Send Email</a>
            : <span className={cn(tool, "cursor-not-allowed text-ink-muted hover:bg-transparent")} title="This provider has no email address."><Mail className="size-3.5" />Send Email</span>)}
          <details className="relative border-r border-[#ebeaf2]">
            <summary className={cn(tool, "cursor-pointer list-none border-r-0")}><Printer className="size-3.5" />PDF/Print <ChevronDown className="size-3.5" /></summary>
            <div className="absolute left-0 z-40 mt-1 w-44 rounded-md border border-line bg-white py-1 shadow-lg">
              <a href={invoiceHref({ docKey: `vpay:${p.id}` })} target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">View PDF</a>
              <a href={invoiceHref({ docKey: `vpay:${p.id}` }, true)} target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">Download / Print</a>
            </div>
          </details>
          <details className="relative border-r border-[#ebeaf2]">
            <summary className={cn(tool, "cursor-pointer list-none border-r-0")}>More <ChevronDown className="size-3.5" /></summary>
            <div className="absolute left-0 z-40 mt-1 w-52 rounded-md border border-line bg-white py-1 shadow-lg">
              <Link href={`${PURCHASES}/vendors/${p.vendorId}`} className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">View Provider</Link>
              {p.journalId && <Link href={`${BOOKS}/journals/${p.journalId}`} className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">View Journal {p.journalNo}</Link>}
              {can(user, BOOKS_PERMISSION, "add") && <Link href={`${base}/new?vendorId=${p.vendorId}`} className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">New Payment for this Provider</Link>}
              {live && can(user, BOOKS_PERMISSION, "delete") && <div className="px-3 py-2"><VoidButton kind="payment" id={p.id} /></div>}
            </div>
          </details>
        </div>

        <div className="px-6 py-4">
          {!live && <Notice tone="warning" className="mb-3">This payment is void; its entry was reversed.</Notice>}
          {p.bankMatch && (
            <div className="mb-4 flex flex-wrap items-center gap-1.5 rounded bg-[#fdf3e7] px-4 py-3 text-[13px] text-ink">
              <AlertTriangle className="size-4 text-[#e88d14]" />
              This transaction is matched in <Link href={`${BOOKS}/banking/${p.bankMatch.accountCode}?line=${p.bankMatch.lineId}`} className="text-[#408dfb] hover:underline">{p.bankMatch.accountName ?? p.bankMatch.accountCode}</Link>
              <span className="text-ink-soft">({formatDate(p.bankMatch.date)} · {p.bankMatch.description})</span>
              <Link href={`${BOOKS}/banking/${p.bankMatch.accountCode}?line=${p.bankMatch.lineId}`} className="inline-flex items-center text-[#408dfb] hover:underline">View statement line <ChevronRight className="size-3.5" /></Link>
            </div>
          )}
          {p.unused > 0 && live && (
            <div className="mb-4 rounded bg-[#eaf2fe] px-4 py-3 text-[13px] text-ink">{inr(p.unused)} of this payment is not set against a bill; it stays as an advance to {p.vendorName}.</div>
          )}
          <PaymentMadePaper p={p} placeOfSupply={placeOfSupply} />
          {p.notes && <p className="mx-auto mt-4 max-w-[800px] text-[13px] text-ink-soft"><span className="font-medium text-ink">Notes:</span> {p.notes}</p>}
          <div className="mx-auto mt-4 max-w-[800px]"><RecordAttachments entity="vendor_payment" id={p.id} attachments={files.ok ? files.data ?? [] : []} canEdit={live && can(user, BOOKS_PERMISSION, "edit")} /></div>
        </div>

        <DocJournal kind="Vendor Payment" date={p.journalDate ?? p.date} lines={p.journalLines ?? []} journal={p.journalId ? { id: p.journalId, no: p.journalNo } : null}
          empty="No entry posted for this payment." />
        <div className="border-t border-[#ebeaf2] px-6 py-5">
          <h3 className="mb-3 text-[15px] font-medium text-ink">History</h3>
          <HistoryList result={history} />
        </div>
      </section>
    </div>
  );
}
