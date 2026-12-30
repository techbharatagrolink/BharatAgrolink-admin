import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronDown, Pencil, Plus, X } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getBills, getExpenses, getPurchaseHistory, getVendor, getVendorCredits, getVendorInvoiceFiles, getVendorPayments, getVendors } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS_PERMISSION, invoiceHref } from "@/components/admin/finance/books/books-parts";
import { HistoryList, PURCHASES } from "@/components/admin/finance/purchases/purchase-parts";
import { InvoiceFiles } from "@/components/admin/finance/purchases/invoice-files";
import { TREATMENT_LABEL } from "@/components/admin/finance/purchases/purchase-forms";
import { inr } from "@/components/admin/finance/sales/sales-view";

export const metadata = { title: "Provider" };

/*
 * One provider (Zoho Books calls them vendors), laid out like Zoho's vendor screen and our customer screen: the
 * provider list on the left; on the right the name, Edit, New Transaction and the tabs Overview (address, other
 * details, payables), Comments (history), Transactions (bills, payments made, expenses, vendor credits) and
 * Statement (bills against payments with a running balance).
 */

const tool = "inline-flex h-9 items-center gap-1.5 rounded-md border border-[#e4e4ec] bg-white px-3 text-[13px] text-ink hover:bg-[#f2f3f7]";
const h = "px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6c718a]";
const blue = "text-[#408dfb] hover:underline";
const TABS = [["overview", "Overview"], ["comments", "Comments"], ["transactions", "Transactions"], ["statement", "Statement"]];
const STATUS_TONE = { paid: "text-[#1f9d55]", partially_paid: "text-[#e88d14]", open: "text-[#408dfb]", overdue: "text-[#d6475d]", void: "text-[#6c718a]" };

function Row({ label, children }) {
  return <div className="grid grid-cols-[170px_1fr] gap-3 py-1.5 text-[14px]"><dt className="text-[#6c718a]">{label}</dt><dd className="break-words text-ink">{children || "—"}</dd></div>;
}
function Section({ title, children }) {
  return (
    <div className="mb-6">
      <h3 className="mb-2 border-b border-[#ebeaf2] pb-2 text-[13px] font-semibold uppercase tracking-[0.04em] text-ink">{title}</h3>
      {children}
    </div>
  );
}
function Block({ title, count, newHref, head, empty, children }) {
  return (
    <div className="rounded-md border border-[#ebeaf2]">
      <div className="flex items-center justify-between px-4 py-3">
        <h3 className="text-[15px] font-medium text-ink">{title} <span className="text-xs text-ink-soft">({count})</span></h3>
        {newHref && <Link href={newHref} className="inline-flex items-center gap-1 text-[13px] text-[#408dfb]"><Plus className="size-3.5" />New</Link>}
      </div>
      <table className="w-full text-[13px]">
        <thead className="border-y border-[#ebeaf2] bg-[#f9f9fb]"><tr>{head.map(([l, right]) => <th key={l} className={cn(h, right ? "text-right" : "text-left")}>{l}</th>)}</tr></thead>
        <tbody>{count === 0 ? <tr><td colSpan={head.length} className="px-3 py-5 text-center text-ink-muted">{empty}</td></tr> : children}</tbody>
      </table>
    </div>
  );
}

/** Bills raise what we owe, payments and credits lower it; oldest first with a running balance. */
function statementRows(v, bills, payments, credits) {
  const out = [];
  if (v.openingBalance) out.push({ date: "", kind: "Opening Balance", no: "", href: null, amount: Number(v.openingBalance), payment: 0 });
  for (const b of bills) if (b.status !== "void") out.push({ date: b.billDate, kind: "Bill", no: b.billNo, href: `${PURCHASES}/bills/${b.id}`, amount: Number(b.payable) || 0, payment: 0 });
  for (const p of payments) if (p.status !== "void") out.push({ date: p.date, kind: "Payment Made", no: p.paymentNo, href: `${PURCHASES}/payments/${p.id}`, amount: 0, payment: Number(p.amount) || 0 });
  for (const c of credits) if (c.status !== "void") out.push({ date: c.date, kind: "Vendor Credit", no: c.creditNo, href: `${PURCHASES}/vendor-credits/${c.id}`, amount: 0, payment: Number(c.total) || 0 });
  out.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return out.reduce((acc, r) => {
    const prev = acc.length ? acc[acc.length - 1].balance : 0;
    acc.push({ ...r, balance: prev + r.amount - r.payment });
    return acc;
  }, []);
}

export default async function VendorPage({ params, searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Provider" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  if (!(Number(id) > 0)) notFound();
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab : "overview";
  const needDocs = tab === "transactions" || tab === "statement";
  const none = Promise.resolve(null);
  const [vendor, list, bills, payments, expenses, credits, history, files] = await Promise.all([
    getVendor(id, user), getVendors({}, user),
    needDocs ? getBills({ vendorId: id }, user) : none,
    needDocs ? getVendorPayments({ vendorId: id }, user) : none,
    tab === "transactions" ? getExpenses({ vendorId: id, from: "2026-04-01" }, user) : none,
    needDocs ? getVendorCredits({ vendorId: id }, user) : none,
    tab === "comments" ? getPurchaseHistory("vendor", id, user) : none,
    tab === "transactions" ? getVendorInvoiceFiles(id, user) : none,
  ]);
  if (!vendor.ok) return (<><PageHeader title="Provider" /><Notice tone="warning">{vendor.message}</Notice></>);
  const v = vendor.data;
  const rows = list.ok ? list.data ?? [] : [];
  const base = `${PURCHASES}/vendors`;
  const canAdd = can(user, BOOKS_PERMISSION, "add");
  const canEdit = can(user, BOOKS_PERMISSION, "edit");
  const tabCls = (on) => cn("border-b-2 px-1 pb-3 text-[15px]", on ? "border-[#408dfb] font-medium text-ink" : "border-transparent text-ink-soft hover:text-ink");
  const rowsOf = (r) => (r?.ok ? r.data?.rows ?? (Array.isArray(r.data) ? r.data : []) : []);
  const [billRows, payRows, expRows, creditRows] = [rowsOf(bills), rowsOf(payments), rowsOf(expenses), rowsOf(credits)];
  const failed = [bills, payments, expenses, credits].find((r) => r && !r.ok);
  const st = tab === "statement" ? statementRows(v, billRows, payRows, creditRows) : [];
  const billed = st.reduce((t, r) => t + r.amount, 0);
  const paid = st.reduce((t, r) => t + r.payment, 0);

  return (
    <div className="-mx-3 -mt-5 flex min-h-[calc(100vh-4rem)] bg-white sm:-mx-5 lg:-mx-6">
      <aside className="hidden w-[320px] shrink-0 flex-col border-r border-[#ebeaf2] lg:flex">
        <div className="flex items-center justify-between border-b border-[#ebeaf2] px-4 py-3">
          <Link href={base} className="inline-flex items-center gap-1 text-[17px] font-medium text-ink">Active Providers <ChevronDown className="size-4 text-[#408dfb]" /></Link>
          {canAdd && <Link href={`${base}/new`} title="New provider" className="inline-flex size-8 items-center justify-center rounded-md bg-[#408dfb] text-white hover:bg-[#2f7ae5]"><Plus className="size-4" /></Link>}
        </div>
        <ul className="flex-1 overflow-y-auto">
          {rows.map((x) => (
            <li key={x.id}>
              <Link href={`${base}/${x.id}`} className={cn("block border-b border-[#f0f0f4] px-4 py-3 hover:bg-[#f7f9fc]", String(x.id) === String(v.id) && "bg-[#eef1f8]")}>
                <div className="truncate text-[14px] text-ink">{x.displayName}</div>
                <div className="mt-0.5 text-[13px] tabular-nums text-[#6c718a]">{inr(x.payables)}</div>
              </Link>
            </li>
          ))}
        </ul>
      </aside>

      <section className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ebeaf2] px-6 py-3">
          <h1 className="text-[20px] font-medium text-ink">{v.displayName}{!v.isActive && <span className="ml-2 text-[12px] text-[#d6475d]">Inactive</span>}</h1>
          <div className="flex items-center gap-2">
            {canEdit && <Link href={`${base}/${v.id}/edit`} className={tool}><Pencil className="size-3.5" />Edit</Link>}
            {canAdd && (
              <details className="relative">
                <summary className="inline-flex h-9 cursor-pointer list-none items-center gap-1 rounded-md bg-[#408dfb] px-3 text-[13px] font-medium text-white hover:bg-[#2f7ae5]">New Transaction <ChevronDown className="size-3.5" /></summary>
                <div className="absolute right-0 z-40 mt-1 w-48 rounded-md border border-line bg-white py-1 shadow-lg">
                  <Link href={`${PURCHASES}/bills/new?vendorId=${v.id}`} className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">Bill</Link>
                  <Link href={`${PURCHASES}/payments/new?vendorId=${v.id}`} className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">Bill Payment</Link>
                  <Link href={`${PURCHASES}/expenses/new?vendorId=${v.id}`} className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">Expense</Link>
                  <Link href={`${PURCHASES}/vendor-credits/new?vendorId=${v.id}`} className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">Vendor Credits</Link>
                </div>
              </details>
            )}
            <Link href={base} title="Close" className="text-[#d6475d]"><X className="size-5" /></Link>
          </div>
        </div>
        <nav className="flex gap-7 border-b border-[#ebeaf2] px-6 pt-4">
          {TABS.map(([k, l]) => <Link key={k} href={`${base}/${v.id}${k === "overview" ? "" : `?tab=${k}`}`} className={tabCls(tab === k)}>{l}</Link>)}
        </nav>

        {failed && <div className="px-6 pt-6"><Notice tone="warning">{failed.message}</Notice></div>}

        {tab === "overview" && (
          <div className="grid gap-8 p-6 xl:grid-cols-[400px_1fr]">
            <div>
              <div className="mb-6 rounded-md bg-[#f9f9fb] px-4 py-3">
                <div className="text-[14px] font-medium text-ink">{v.companyName || v.displayName}</div>
                <div className="mt-2 border-t border-[#ebeaf2] pt-2 text-[13px] text-ink-soft">
                  {v.email || v.phone ? <>{v.email && <div>{v.email}</div>}{v.phone && <div>{v.phone}</div>}</> : "There is no primary contact information."}
                </div>
              </div>
              <Section title="Address">
                <div className="text-[13px] text-[#6c718a]">Billing Address</div>
                <p className="mb-3 whitespace-pre-line text-[14px] text-ink">{v.address || "No Billing Address"}</p>
              </Section>
              <Section title="Other Details">
                <dl>
                  <Row label="Default Currency">INR</Row>
                  <Row label="GST Treatment">{TREATMENT_LABEL[v.gstTreatment] ?? v.gstTreatment}</Row>
                  <Row label="GSTIN">{v.gstin}</Row>
                  <Row label="Business Legal Name">{v.legalName}</Row>
                  <Row label="Source of Supply">{v.sourceState}</Row>
                  <Row label="PAN">{v.pan}</Row>
                  <Row label="MSME Registered">{v.msme ? "Yes" : "No"}</Row>
                  <Row label="TDS">{v.tdsSection ? `${v.tdsSection} @ ${v.tdsRate}%` : null}</Row>
                </dl>
              </Section>
              <Section title="Bank Details"><p className="whitespace-pre-line text-[14px] text-ink">{v.bankDetails || "—"}</p></Section>
              {v.remarks && <Section title="Remarks"><p className="whitespace-pre-line text-[14px] text-ink">{v.remarks}</p></Section>}
            </div>
            <div>
              <div className="mb-1 text-[13px] text-[#6c718a]">Payment due period</div>
              <div className="mb-6 text-[14px] text-ink">{v.paymentTermsDays ? `Net ${v.paymentTermsDays}` : "Due on Receipt"}</div>
              <h3 className="mb-2 text-[18px] text-ink">Payables</h3>
              <table className="w-full max-w-2xl text-[14px]">
                <thead className="border-y border-[#ebeaf2] bg-[#f9f9fb]"><tr><th className={cn(h, "text-left")}>Currency</th><th className={cn(h, "text-right")}>Outstanding Payables</th><th className={cn(h, "text-right")}>Unused Credits</th></tr></thead>
                <tbody><tr className="border-b border-[#f0f0f4]"><td className="px-3 py-2.5">INR- Indian Rupee</td><td className="px-3 py-2.5 text-right tabular-nums">{inr(v.payables)}</td><td className="px-3 py-2.5 text-right tabular-nums">{inr(v.unusedCredits)}</td></tr></tbody>
              </table>
              <div className="mt-3 text-[14px]">
                {v.openingBalance ? <span className="text-ink-soft">Opening balance {inr(v.openingBalance)}</span>
                  : canEdit ? <Link href={`${base}/${v.id}/edit`} className={blue}>Enter Opening Balance</Link> : null}
              </div>
            </div>
          </div>
        )}

        {tab === "comments" && <div className="max-w-3xl p-6"><HistoryList result={history} /></div>}

        {tab === "transactions" && (
          <div className="space-y-6 p-6">
            <Block title="Bills" count={billRows.length} newHref={canAdd ? `${PURCHASES}/bills/new?vendorId=${v.id}` : null} empty="There are no bills"
              head={[["Date"], ["Bill#"], ["Due Date"], ["Amount", true], ["Balance Due", true], ["Status"]]}>
              {billRows.map((b) => (
                <tr key={b.id} className="border-b border-[#f0f0f4]">
                  <td className="px-3 py-2">{formatDate(b.billDate)}</td>
                  <td className="px-3 py-2"><Link href={`${PURCHASES}/bills/${b.id}`} className={blue}>{b.billNo}</Link></td>
                  <td className="px-3 py-2">{b.dueDate ? formatDate(b.dueDate) : ""}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{inr(b.payable)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{inr(b.balanceDue)}</td>
                  <td className={cn("px-3 py-2 text-[12px] font-medium uppercase", STATUS_TONE[b.status])}>{String(b.status ?? "").replace("_", " ")}</td>
                </tr>
              ))}
            </Block>
            <InvoiceFiles rows={rowsOf(files)} canAdd={canAdd} />
            <Block title="Bill Payments" count={payRows.length} newHref={canAdd ? `${PURCHASES}/payments/new?vendorId=${v.id}` : null} empty="No payments have been made or recorded yet."
              head={[["Date"], ["Payment#"], ["Reference Number"], ["Payment Mode"], ["Amount", true], ["Unused Amount", true]]}>
              {payRows.map((p) => (
                <tr key={p.id} className={cn("border-b border-[#f0f0f4]", p.status === "void" && "opacity-55")}>
                  <td className="px-3 py-2">{formatDate(p.date)}</td>
                  <td className="px-3 py-2"><Link href={`${PURCHASES}/payments/${p.id}`} className={blue}>{p.paymentNo}</Link></td>
                  <td className="max-w-[220px] truncate px-3 py-2">{p.reference ?? ""}</td>
                  <td className="px-3 py-2">{p.mode}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{inr(p.amount)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{inr(p.unused)}</td>
                </tr>
              ))}
            </Block>
            <Block title="Expenses" count={expRows.length} newHref={canAdd ? `${PURCHASES}/expenses/new?vendorId=${v.id}` : null} empty="There are no expenses"
              head={[["Date"], ["Expense Account"], ["Paid Through"], ["Invoice#"], ["Amount", true]]}>
              {expRows.map((e) => (
                <tr key={e.id} className="border-b border-[#f0f0f4]">
                  <td className="px-3 py-2"><Link href={`${PURCHASES}/expenses/${e.id}`} className={blue}>{formatDate(e.date)}</Link></td>
                  <td className="px-3 py-2">{e.expenseAccountName}</td>
                  <td className="px-3 py-2">{e.paidThroughName}</td>
                  <td className="px-3 py-2">{e.invoiceNo ?? ""}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{inr(e.total)}</td>
                </tr>
              ))}
            </Block>
            <Block title="Vendor Credits" count={creditRows.length} newHref={canAdd ? `${PURCHASES}/vendor-credits/new?vendorId=${v.id}` : null} empty="There are no vendor credits"
              head={[["Date"], ["Credit Note#"], ["Bill#"], ["Amount", true], ["Balance", true], ["Status"]]}>
              {creditRows.map((c) => (
                <tr key={c.id} className="border-b border-[#f0f0f4]">
                  <td className="px-3 py-2">{formatDate(c.date)}</td>
                  <td className="px-3 py-2"><Link href={`${PURCHASES}/vendor-credits/${c.id}`} className={blue}>{c.creditNo}</Link></td>
                  <td className="px-3 py-2">{c.billNo ?? ""}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{inr(c.total)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{inr(c.balance)}</td>
                  <td className="px-3 py-2 text-[12px] font-medium uppercase">{c.status}</td>
                </tr>
              ))}
            </Block>
          </div>
        )}

        {tab === "statement" && (
          <div className="p-6">
            <div className="mx-auto mb-3 flex max-w-4xl justify-end gap-2 text-[13px]">
              <a href={invoiceHref({ docKey: `vstmt:${v.id}` })} target="_blank" rel="noopener noreferrer" className="rounded border border-[#d6d6e0] bg-white px-3 py-1.5 text-ink hover:bg-[#f2f3f7]">View PDF</a>
              <a href={invoiceHref({ docKey: `vstmt:${v.id}` }, true)} target="_blank" rel="noopener noreferrer" className="rounded border border-[#d6d6e0] bg-white px-3 py-1.5 text-ink hover:bg-[#f2f3f7]">Download / Print</a>
            </div>
            <div className="mx-auto max-w-4xl border border-[#e4e4ec] px-8 py-8">
              <div className="text-center"><div className="text-[13px] text-[#6c718a]">Agrolink Manufacturing Pvt. Ltd.</div><h2 className="mt-1 text-xl">Vendor Statement</h2><div className="mt-1 text-[13px]">{v.displayName}</div></div>
              <div className="ml-auto mt-6 w-72 text-[13px]">
                <div className="bg-[#f2f3f7] px-3 py-1.5 font-semibold">Account Summary</div>
                <div className="flex justify-between px-3 py-1"><span>Billed Amount</span><span className="tabular-nums">{inr(billed)}</span></div>
                <div className="flex justify-between px-3 py-1"><span>Amount Paid</span><span className="tabular-nums">{inr(paid)}</span></div>
                <div className="flex justify-between border-t border-[#21263c] px-3 py-1.5 font-semibold"><span>Balance Due</span><span className="tabular-nums">{inr(billed - paid)}</span></div>
              </div>
              <table className="mt-6 w-full text-[13px]">
                <thead className="bg-[#21263c] text-white"><tr><th className="px-3 py-2 text-left">Date</th><th className="px-3 py-2 text-left">Transactions</th><th className="px-3 py-2 text-left">Details</th><th className="px-3 py-2 text-right">Amount</th><th className="px-3 py-2 text-right">Payments</th><th className="px-3 py-2 text-right">Balance</th></tr></thead>
                <tbody>
                  {st.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-ink-muted">No bills or payments yet. Expenses paid on the spot are under Transactions.</td></tr>}
                  {st.map((e, i) => (
                    <tr key={i} className="border-b border-[#f0f0f4]">
                      <td className="px-3 py-2">{e.date ? formatDate(e.date) : ""}</td>
                      <td className="px-3 py-2">{e.kind}</td>
                      <td className="px-3 py-2">{e.href ? <Link href={e.href} className={blue}>{e.no}</Link> : e.no}</td>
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
      </section>
    </div>
  );
}
