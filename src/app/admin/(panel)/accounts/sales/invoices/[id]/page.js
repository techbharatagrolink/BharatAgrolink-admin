import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronDown, Copy, Pencil, Plus, Printer, Wallet, X } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getCustomer, getHistory, getSalesDoc, getSalesDocs } from "@/lib/services/admin/finance-sales";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS, BOOKS_PERMISSION, invoiceHref } from "@/components/admin/finance/books/books-parts";
import { SALES, SalesStatus, SourceBadge } from "@/components/admin/finance/sales/sales-parts";
import { VoidSalesButton } from "@/components/admin/finance/sales/sales-forms";
import { DocJournal, inr } from "@/components/admin/finance/sales/sales-view";
import { CommentsHistory, SendButton } from "@/components/admin/finance/sales/sales-tools";

export const metadata = { title: "Invoice" };

/*
 * One invoice / credit note, laid out like Zoho Books: the list on the left; on the right the number, toolbar
 * (Record Payment · PDF/Print · Void), the invoice itself, its payments and the Journal it posted.
 */

const tool = "inline-flex h-10 items-center gap-1.5 border-r border-[#ebeaf2] px-4 text-[13px] text-ink hover:bg-[#f2f3f7]";
const LIST_TONE = { paid: "text-[#1f9d55]", partial: "text-[#e88d14]", open: "text-[#408dfb]", void: "text-[#6c718a]" };

export default async function InvoicePage({ params, searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Invoice" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  if (!(Number(id) > 0)) notFound();
  const sp = await searchParams;
  const result = await getSalesDoc(id, user);
  if (!result.ok) return (<><PageHeader title="Invoice" /><Notice tone="warning">{result.message}</Notice></>);
  const d = result.data;
  const credit = d.type === "credit_note";
  const [list, history, cust] = await Promise.all([
    getSalesDocs(d.type, { source: sp.source, status: sp.status, page: sp.page }, user),
    getHistory("sales_doc", d.id, user),
    d.customerId ? getCustomer(d.customerId, user) : Promise.resolve(null),
  ]);
  const rows = list.ok ? list.data.rows : [];
  const listBase = `${SALES}/${credit ? "credit-notes" : "invoices"}`;
  const keep = (extra = {}) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ source: sp.source, status: sp.status, page: sp.page, ...extra })) if (v) q.set(k, String(v));
    return q.size ? `?${q}` : "";
  };
  const offline = d.source === "offline" && d.status !== "void";
  const docKey = `sales:${d.id}`;

  return (
    <div className="-mx-3 -mt-5 flex min-h-[calc(100vh-4rem)] bg-white sm:-mx-5 lg:-mx-6">
      <aside className="hidden w-[350px] shrink-0 flex-col border-r border-[#ebeaf2] lg:flex">
        <div className="flex items-center justify-between border-b border-[#ebeaf2] px-4 py-3">
          <Link href={listBase} className="inline-flex items-center gap-1 text-[17px] font-medium text-ink">{credit ? "All Credit Notes" : "All Invoices"} <ChevronDown className="size-4 text-[#408dfb]" /></Link>
          {can(user, BOOKS_PERMISSION, "add") && <Link href={`${listBase}/new`} title="New" className="inline-flex size-8 items-center justify-center rounded-md bg-[#408dfb] text-white hover:bg-[#2f7ae5]"><Plus className="size-4" /></Link>}
        </div>
        <ul className="flex-1 overflow-y-auto">
          {rows.map((x) => (
            <li key={x.id}>
              <Link href={`${SALES}/invoices/${x.id}${keep()}`} className={cn("block border-b border-[#f0f0f4] px-4 py-3 hover:bg-[#f7f9fc]", String(x.id) === String(d.id) && "bg-[#eef1f8]")}>
                <div className="flex justify-between gap-2 text-[14px] text-ink"><span className="truncate">{x.customer}</span><span className="tabular-nums">{inr(x.total)}</span></div>
                <div className="mt-1 text-[13px] text-[#6c718a]">{x.no} · {formatDate(x.date)}</div>
                <div className={cn("mt-1 text-[12px] font-medium uppercase", LIST_TONE[x.status] ?? "text-ink-soft")}>{x.settledBy === "payout" && x.status === "open" ? "To deduct in payout" : x.status === "partial" ? "Partially paid" : x.status}</div>
              </Link>
            </li>
          ))}
          {rows.length === 0 && <li className="px-4 py-6 text-sm text-ink-muted">Nothing here.</li>}
        </ul>
        {list.ok && list.data.total > list.data.limit && (
          <div className="flex justify-between border-t border-[#ebeaf2] px-4 py-2 text-xs">
            {list.data.page > 1 ? <Link href={`${SALES}/invoices/${d.id}${keep({ page: list.data.page - 1 })}`} className="text-[#408dfb]">‹ Previous</Link> : <span />}
            <span className="text-ink-soft">{list.data.total} {credit ? "credit notes" : "invoices"}</span>
            {list.data.page * list.data.limit < list.data.total ? <Link href={`${SALES}/invoices/${d.id}${keep({ page: list.data.page + 1 })}`} className="text-[#408dfb]">Next ›</Link> : <span />}
          </div>
        )}
      </aside>

      <section className="min-w-0 flex-1 bg-white">
        <div className="flex items-center justify-between border-b border-[#ebeaf2] px-6 py-3">
          <h1 className="text-[20px] font-medium text-ink">{d.no}</h1>
          <Link href={listBase} title="Close" className="text-[#d6475d]"><X className="size-5" /></Link>
        </div>
        <div className="flex flex-wrap items-center border-b border-[#ebeaf2] bg-[#f9f9fb]">
          {offline && can(user, BOOKS_PERMISSION, "edit") && <Link href={`${SALES}/invoices/${d.id}/edit`} className={tool}><Pencil className="size-3.5" />Edit</Link>}
          {d.status !== "void" && can(user, BOOKS_PERMISSION, "add") && <SendButton kind="sales_doc" id={d.id} no={d.no} to={cust?.ok ? cust.data.email : ""} />}
          {offline && !credit && d.due > 0 && can(user, BOOKS_PERMISSION, "add") && <Link href={`${SALES}/payments/new?docId=${d.id}`} className={tool}><Wallet className="size-3.5" />Record Payment</Link>}
          {d.status !== "void" && (
            <details className="relative border-r border-[#ebeaf2]">
              <summary className={cn(tool, "cursor-pointer list-none border-r-0")}><Printer className="size-3.5" />PDF/Print <ChevronDown className="size-3.5" /></summary>
              <div className="absolute left-0 z-40 mt-1 w-44 rounded-md border border-line bg-white py-1 shadow-lg">
                <a href={invoiceHref({ docKey })} target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">View PDF</a>
                <a href={invoiceHref({ docKey }, true)} target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">Download / Print</a>
              </div>
            </details>
          )}
          {d.source === "offline" && !credit && can(user, BOOKS_PERMISSION, "add") && <Link href={`${SALES}/invoices/new?clone=${d.id}`} className={tool}><Copy className="size-3.5" />Clone</Link>}
          {offline && can(user, BOOKS_PERMISSION, "delete") && <span className="px-3"><VoidSalesButton kind="doc" id={d.id} /></span>}
          <span className="ml-auto flex items-center gap-3 px-4 text-xs"><SourceBadge source={d.source} /><SalesStatus status={d.status} dueDate={d.dueDate} settledBy={d.settledBy} /></span>
        </div>

        <div className="bg-[#f7f7fa] px-6 py-5">
          {d.status === "void" && <Notice tone="warning" className="mb-3">This document is void; its entry was reversed.</Notice>}
          {d.payoutLines && (
            <div className="mb-3 rounded bg-[#eaf2fe] px-4 py-2.5 text-[13px] text-ink">
              Raised from the seller payout lines. <Link href={d.payoutLines.link} className="text-[#408dfb] hover:underline">Open in Vendor payout items</Link>
            </div>
          )}
          <div className="mx-auto max-w-[850px] border border-[#e4e4ec] bg-white shadow-sm">
            <iframe title={`${d.no} invoice`} src={invoiceHref({ docKey })} className="h-[1100px] w-full border-0" />
          </div>
        </div>

        <div className="px-6 py-5">
          <h3 className="mb-2 text-[15px] font-medium text-ink">Payments Received <span className="ml-1 rounded-full bg-[#eef1f8] px-2 text-xs text-ink-soft">{d.receipts.length}</span></h3>
          <table className="w-full border-collapse text-[13px]">
            <thead className="border-y border-[#ebeaf2] bg-[#f9f9fb] text-[11px] uppercase tracking-[0.04em] text-[#6c718a]">
              <tr><th className="px-3 py-2 text-left">Date</th><th className="px-3 py-2 text-left">Payment#</th><th className="px-3 py-2 text-left">Reference#</th><th className="px-3 py-2 text-left">Payment Mode</th><th className="px-3 py-2 text-right">Amount</th></tr>
            </thead>
            <tbody>
              {d.receipts.length === 0 && <tr><td colSpan={5} className="px-3 py-5 text-center text-ink-muted">{d.settledBy === "payout" ? "Not deducted yet: the payout of these lines is still pending." : "No payment yet."}</td></tr>}
              {d.receipts.map((r) => (
                <tr key={r.id} className="border-b border-[#f0f0f4]">
                  <td className="px-3 py-2.5">{formatDate(r.date)}</td>
                  <td className="px-3 py-2.5"><Link href={`${SALES}/payments/${r.id}`} className="text-[#408dfb] hover:underline">{r.id}</Link></td>
                  <td className="px-3 py-2.5">{r.reference ?? ""}</td>
                  <td className="px-3 py-2.5">{r.mode ?? ""}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{inr(r.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td colSpan={4} className="px-3 pt-3 text-right text-ink-soft">{d.settledBy === "payout" && d.due > 0 ? "Balance Due (deducted from the seller's next payout)" : "Balance Due"}</td><td className="px-3 pt-3 text-right font-semibold tabular-nums">{inr(d.due)}</td></tr>
            </tfoot>
          </table>
        </div>

        {d.deliveryJournal?.lines?.length ? (
          <DocJournal kind="Invoice" date={d.date} lines={d.deliveryJournal.lines}
            note={`Booked at delivery in ${d.deliveryJournal.entries.length} order delivery ${d.deliveryJournal.entries.length === 1 ? "entry" : "entries"} (${d.deliveryJournal.items} payout line${d.deliveryJournal.items === 1 ? "" : "s"}): the service charge and its GST are taken out of the order money held in Order Clearing, and the seller payout pays out the rest.`}>
            <div className="mt-4 text-[13px] text-ink-soft">
              Entries:{" "}
              {d.deliveryJournal.entries.map((e, i) => (
                <span key={e.id}>{i > 0 && ", "}<Link href={`${BOOKS}/journals/${e.id}`} className="text-[#408dfb] hover:underline">{e.no}</Link> <span className="text-xs">({formatDate(e.date)})</span></span>
              ))}
            </div>
          </DocJournal>
        ) : (
          <DocJournal kind={credit ? "Credit Note" : "Invoice"} date={d.date} lines={d.journalLines ?? []} journal={d.journal}
            empty={d.settledBy === "payout"
              ? "The order delivery entries of these payout lines are not posted yet, so the service charge is not in the books yet."
              : "No entry posted for this document."} />
        )}
        <div className="border-t border-[#ebeaf2] px-6 py-5">
          <h3 className="mb-3 text-[15px] font-medium text-ink">Comments &amp; History</h3>
          <CommentsHistory kind="sales_doc" id={d.id} events={history.ok ? history.data : []} />
        </div>
      </section>
    </div>
  );
}
