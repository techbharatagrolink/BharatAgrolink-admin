import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronDown, Pencil, Plus, X } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getCustomer, getCustomers, getHistory } from "@/lib/services/admin/finance-sales";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS_PERMISSION, invoiceHref } from "@/components/admin/finance/books/books-parts";
import { SALES } from "@/components/admin/finance/sales/sales-parts";
import { inr } from "@/components/admin/finance/sales/sales-view";
import { CommentsHistory } from "@/components/admin/finance/sales/sales-tools";

export const metadata = { title: "Customer" };

/*
 * One customer, laid out like Zoho Books: the customer list on the left; on the right the name, Edit and New
 * Transaction, and the tabs Overview (contact + receivables), Transactions (invoices, credit notes, payments),
 * Statement (running balance) and Comments.
 */

const tool = "inline-flex h-9 items-center gap-1.5 rounded-md border border-[#e4e4ec] bg-white px-3 text-[13px] text-ink hover:bg-[#f2f3f7]";
const h = "px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6c718a]";
const STATUS_TONE = { paid: "text-[#1f9d55]", partial: "text-[#e88d14]", open: "text-[#408dfb]", void: "text-[#6c718a]" };

function Row({ label, children }) {
  return <div className="grid grid-cols-[150px_1fr] gap-3 py-1.5 text-[14px]"><dt className="text-[#6c718a]">{label}</dt><dd className="break-words text-ink">{children || "—"}</dd></div>;
}

export default async function CustomerPage({ params, searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Customer" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  if (!(Number(id) > 0)) notFound();
  const sp = await searchParams;
  const tab = ["overview", "transactions", "statement", "comments"].includes(sp.tab) ? sp.tab : "overview";
  const [res, list, history] = await Promise.all([
    getCustomer(id, user), getCustomers({ q: sp.q }, user), tab === "comments" ? getHistory("customer", id, user) : Promise.resolve(null),
  ]);
  if (!res.ok) return (<><PageHeader title="Customer" /><Notice tone="warning">{res.message}</Notice></>);
  const c = res.data;
  const rows = list.ok ? list.data : [];
  const base = `${SALES}/customers`;
  const tabCls = (on) => cn("border-b-2 px-1 pb-3 text-[15px]", on ? "border-[#408dfb] font-medium text-ink" : "border-transparent text-ink-soft hover:text-ink");
  const invoices = c.docs.filter((d) => d.type === "invoice");
  const credits = c.docs.filter((d) => d.type === "credit_note");

  return (
    <div className="-mx-3 -mt-5 flex min-h-[calc(100vh-4rem)] bg-white sm:-mx-5 lg:-mx-6">
      <aside className="hidden w-[320px] shrink-0 flex-col border-r border-[#ebeaf2] lg:flex">
        <div className="flex items-center justify-between border-b border-[#ebeaf2] px-4 py-3">
          <Link href={base} className="inline-flex items-center gap-1 text-[17px] font-medium text-ink">Active Customers <ChevronDown className="size-4 text-[#408dfb]" /></Link>
          {can(user, BOOKS_PERMISSION, "add") && <Link href={`${base}/new`} title="New customer" className="inline-flex size-8 items-center justify-center rounded-md bg-[#408dfb] text-white hover:bg-[#2f7ae5]"><Plus className="size-4" /></Link>}
        </div>
        <ul className="flex-1 overflow-y-auto">
          {rows.map((x) => (
            <li key={x.id}>
              <Link href={`${base}/${x.id}`} className={cn("block border-b border-[#f0f0f4] px-4 py-3 hover:bg-[#f7f9fc]", String(x.id) === String(c.id) && "bg-[#eef1f8]")}>
                <div className="truncate text-[14px] text-ink">{x.name}</div>
                <div className="mt-0.5 text-[13px] tabular-nums text-[#6c718a]">{inr(x.balance)}</div>
              </Link>
            </li>
          ))}
        </ul>
      </aside>

      <section className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ebeaf2] px-6 py-3">
          <h1 className="text-[20px] font-medium text-ink">{c.name}</h1>
          <div className="flex items-center gap-2">
            {can(user, BOOKS_PERMISSION, "edit") && <Link href={`${base}/${c.id}/edit`} className={tool}><Pencil className="size-3.5" />Edit</Link>}
            {can(user, BOOKS_PERMISSION, "add") && (
              <details className="relative">
                <summary className="inline-flex h-9 cursor-pointer list-none items-center gap-1 rounded-md bg-[#408dfb] px-3 text-[13px] font-medium text-white hover:bg-[#2f7ae5]">New Transaction <ChevronDown className="size-3.5" /></summary>
                <div className="absolute right-0 z-40 mt-1 w-48 rounded-md border border-line bg-white py-1 shadow-lg">
                  <Link href={`${SALES}/invoices/new`} className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">Invoice</Link>
                  <Link href={`${SALES}/payments/new`} className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">Customer Payment</Link>
                  <Link href={`${SALES}/credit-notes/new`} className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">Credit Note</Link>
                </div>
              </details>
            )}
            <Link href={base} title="Close" className="text-[#d6475d]"><X className="size-5" /></Link>
          </div>
        </div>
        <nav className="flex gap-7 border-b border-[#ebeaf2] px-6 pt-4">
          {[["overview", "Overview"], ["transactions", "Transactions"], ["statement", "Statement"], ["comments", "Comments"]].map(([k, l]) => (
            <Link key={k} href={`${base}/${c.id}${k === "overview" ? "" : `?tab=${k}`}`} className={tabCls(tab === k)}>{l}</Link>
          ))}
        </nav>

        {tab === "overview" && (
          <div className="grid gap-6 p-6 xl:grid-cols-[360px_1fr]">
            <div>
              <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-[0.04em] text-[#6c718a]">Contact</h3>
              <dl>
                <Row label="Email">{c.email}</Row>
                <Row label="Phone">{c.phone}</Row>
                <Row label="GSTIN">{c.gstin}</Row>
                <Row label="Place of supply">{c.state}</Row>
                <Row label="Billing address">{c.address}</Row>
                <Row label="Payment terms">{c.paymentTermsDays ? `Net ${c.paymentTermsDays}` : "Due on receipt"}</Row>
                <Row label="Customer type">{c.sellerId ? "Marketplace seller" : "Business"}</Row>
              </dl>
            </div>
            <div>
              <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-[0.04em] text-[#6c718a]">Receivables</h3>
              <table className="w-full max-w-xl text-[14px]">
                <thead className="border-y border-[#ebeaf2] bg-[#f9f9fb]"><tr><th className={cn(h, "text-left")}>Currency</th><th className={cn(h, "text-right")}>Outstanding Receivables</th><th className={cn(h, "text-right")}>Unused Credits</th></tr></thead>
                <tbody><tr className="border-b border-[#f0f0f4]"><td className="px-3 py-2.5">INR - Indian Rupee</td><td className="px-3 py-2.5 text-right tabular-nums">{inr(c.balance)}</td><td className="px-3 py-2.5 text-right tabular-nums">{inr(c.unusedCredits)}</td></tr></tbody>
              </table>
              <div className="mt-6 grid max-w-xl grid-cols-3 gap-3">
                {[["Invoiced", c.invoiced], ["Credit Notes", c.credited], ["Received", c.received]].map(([l, v]) => (
                  <div key={l} className="rounded-md border border-[#ebeaf2] px-3 py-2"><div className="text-xs text-ink-soft">{l}</div><div className="mt-1 font-semibold tabular-nums">{inr(v)}</div></div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "transactions" && (
          <div className="space-y-6 p-6">
            {[["Invoices", invoices], ["Credit Notes", credits]].map(([title, docs]) => (
              <div key={title}>
                <h3 className="mb-2 text-[15px] font-medium text-ink">{title} <span className="text-xs text-ink-soft">({docs.length})</span></h3>
                <table className="w-full text-[13px]">
                  <thead className="border-y border-[#ebeaf2] bg-[#f9f9fb]"><tr><th className={cn(h, "text-left")}>Date</th><th className={cn(h, "text-left")}>Number</th><th className={cn(h, "text-left")}>Status</th><th className={cn(h, "text-right")}>Amount</th><th className={cn(h, "text-right")}>Balance Due</th></tr></thead>
                  <tbody>
                    {docs.length === 0 && <tr><td colSpan={5} className="px-3 py-4 text-center text-ink-muted">None.</td></tr>}
                    {docs.map((d) => (
                      <tr key={d.id} className="border-b border-[#f0f0f4]">
                        <td className="px-3 py-2">{formatDate(d.date)}</td>
                        <td className="px-3 py-2"><Link href={`${SALES}/invoices/${d.id}`} className="text-[#408dfb] hover:underline">{d.no}</Link></td>
                        <td className={cn("px-3 py-2 text-[12px] font-medium uppercase", STATUS_TONE[d.status])}>{d.settledBy === "payout" && d.status === "open" ? "To deduct in payout" : d.status}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{inr(d.total)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{inr(d.due)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
            <div>
              <h3 className="mb-2 text-[15px] font-medium text-ink">Customer Payments <span className="text-xs text-ink-soft">({c.receipts.length})</span></h3>
              <table className="w-full text-[13px]">
                <thead className="border-y border-[#ebeaf2] bg-[#f9f9fb]"><tr><th className={cn(h, "text-left")}>Date</th><th className={cn(h, "text-left")}>Payment#</th><th className={cn(h, "text-left")}>Reference#</th><th className={cn(h, "text-left")}>Mode</th><th className={cn(h, "text-left")}>Invoice#</th><th className={cn(h, "text-right")}>Amount</th></tr></thead>
                <tbody>
                  {c.receipts.length === 0 && <tr><td colSpan={6} className="px-3 py-4 text-center text-ink-muted">None.</td></tr>}
                  {c.receipts.map((r) => (
                    <tr key={r.id} className="border-b border-[#f0f0f4]">
                      <td className="px-3 py-2">{formatDate(r.date)}</td>
                      <td className="px-3 py-2"><Link href={`${SALES}/payments/${r.id}`} className="text-[#408dfb] hover:underline">{r.id}</Link></td>
                      <td className="max-w-[220px] truncate px-3 py-2" title={r.reference ?? ""}>{r.reference ?? ""}</td>
                      <td className="px-3 py-2">{r.mode ?? ""}</td>
                      <td className="px-3 py-2">{r.docNo ?? ""}</td>
                      <td className={cn("px-3 py-2 text-right tabular-nums", r.amount < 0 && "text-[#d97706]")}>{inr(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "statement" && (
          <div className="p-6">
            <div className="mx-auto mb-3 flex max-w-4xl justify-end gap-2 text-[13px]">
              <a href={invoiceHref({ docKey: `cstmt:${c.id}` })} target="_blank" rel="noopener noreferrer" className="rounded border border-[#d6d6e0] bg-white px-3 py-1.5 text-ink hover:bg-[#f2f3f7]">View PDF</a>
              <a href={invoiceHref({ docKey: `cstmt:${c.id}` }, true)} target="_blank" rel="noopener noreferrer" className="rounded border border-[#d6d6e0] bg-white px-3 py-1.5 text-ink hover:bg-[#f2f3f7]">Download / Print</a>
            </div>
            <div className="mx-auto max-w-4xl border border-[#e4e4ec] px-8 py-8">
              <div className="text-center"><div className="text-[13px] text-[#6c718a]">Agrolink Manufacturing Pvt. Ltd.</div><h2 className="mt-1 text-xl">Statement of Accounts</h2><div className="mt-1 text-[13px]">{c.name}</div></div>
              <div className="ml-auto mt-6 w-72 text-[13px]">
                <div className="bg-[#f2f3f7] px-3 py-1.5 font-semibold">Account Summary</div>
                {c.openingBalance ? <div className="flex justify-between px-3 py-1"><span>Opening Balance</span><span className="tabular-nums">{inr(c.openingBalance)}</span></div> : null}
                <div className="flex justify-between px-3 py-1"><span>Invoiced Amount</span><span className="tabular-nums">{inr(c.invoiced)}</span></div>
                <div className="flex justify-between px-3 py-1"><span>Credit Notes</span><span className="tabular-nums">{inr(c.credited)}</span></div>
                <div className="flex justify-between px-3 py-1"><span>Amount Received</span><span className="tabular-nums">{inr(c.received)}</span></div>
                <div className="flex justify-between border-t border-[#21263c] px-3 py-1.5 font-semibold"><span>Balance Due</span><span className="tabular-nums">{inr(c.balance)}</span></div>
              </div>
              <table className="mt-6 w-full text-[13px]">
                <thead className="bg-[#21263c] text-white"><tr><th className="px-3 py-2 text-left">Date</th><th className="px-3 py-2 text-left">Transactions</th><th className="px-3 py-2 text-left">Details</th><th className="px-3 py-2 text-right">Amount</th><th className="px-3 py-2 text-right">Payments</th><th className="px-3 py-2 text-right">Balance</th></tr></thead>
                <tbody>
                  {[...c.statement].reverse().map((e, i) => (
                    <tr key={i} className="border-b border-[#f0f0f4]">
                      <td className="px-3 py-2">{e.date ? formatDate(e.date) : ""}</td>
                      <td className="px-3 py-2">{e.kind}</td>
                      <td className="px-3 py-2">{e.id ? <Link href={`${SALES}/${e.href === "payment" ? "payments" : "invoices"}/${e.id}`} className="text-[#408dfb] hover:underline">{e.no}</Link> : null}{e.detail ? <span className="text-ink-soft"> · {e.detail}</span> : null}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{e.amount ? inr(e.amount) : ""}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{e.payment ? inr(e.payment) : ""}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{inr(e.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "comments" && (
          <div className="max-w-3xl p-6"><CommentsHistory kind="customer" id={c.id} events={history?.ok ? history.data : c.comments.map((x) => ({ ...x, kind: "comment", text: x.body }))} /></div>
        )}
      </section>
    </div>
  );
}
