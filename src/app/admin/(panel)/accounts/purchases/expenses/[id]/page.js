import Link from "next/link";
import { ChevronDown, Pencil, Plus, Printer, X } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getExpense, getExpenses, getPurchaseHistory } from "@/lib/services/admin/finance-purchases";
import { getJournal } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS, BOOKS_PERMISSION, invoiceHref, money } from "@/components/admin/finance/books/books-parts";
import { HistoryList, PURCHASES, rupee } from "@/components/admin/finance/purchases/purchase-parts";
import { TREATMENT_LABEL, VoidButton } from "@/components/admin/finance/purchases/purchase-forms";
import { MakeRecurringButton } from "@/components/admin/finance/purchases/recurring-parts";
import { OriginalInvoices } from "@/components/admin/finance/purchases/original-invoices";
import { RecordAttachments } from "@/components/admin/finance/record-attachments";
import { getAttachments } from "@/lib/services/admin/finance-banking";

export const metadata = { title: "Expense Details" };

/*
 * Expense details laid out like Zoho Books: the expense list on the left, the open expense on the right with its
 * toolbar (Edit · Make Recurring · PDF/Print), amount, category tag, Paid Through / Paid To / GST / supply, notes and
 * the Journal it posted. History sits under the journal.
 */

const k = "text-[13px] text-[#6c718a]";
const v = "mt-0.5 text-[14px] text-ink";
const blue = "text-[#408dfb] hover:underline";
const tool = "inline-flex h-10 items-center gap-1.5 border-r border-[#ebeaf2] px-4 text-[13px] text-ink hover:bg-[#f2f3f7]";

function Fact({ label, children }) {
  if (children === null || children === undefined || children === "") return null;
  return <div className="mb-5"><div className={k}>{label}</div><div className={v}>{children}</div></div>;
}

export default async function ExpenseDetailsPage({ params, searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Expense Details" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  const sp = await searchParams;
  const [result, list, history] = await Promise.all([
    getExpense(id, user), getExpenses({ page: sp.page }, user), getPurchaseHistory("expense", id, user),
  ]);
  if (!result.ok) return (<><PageHeader title="Expense Details" /><Notice tone="warning">{result.message}</Notice></>);
  const e = result.data;
  const journal = e.journalId ? await getJournal(e.journalId, user) : null;
  const j = journal?.ok ? journal.data : null;
  const live = e.status !== "void";
  const rows = list.ok ? list.data.rows ?? [] : [];
  const base = `${PURCHASES}/expenses`;
  const tax = e.cgst + e.sgst + e.igst;

  return (
    <div className="-mx-3 -mt-5 flex min-h-[calc(100vh-4rem)] bg-white sm:-mx-5 lg:-mx-6">
      {/* list */}
      <aside className="hidden w-[350px] shrink-0 flex-col border-r border-[#ebeaf2] lg:flex">
        <div className="flex items-center justify-between border-b border-[#ebeaf2] px-4 py-3">
          <Link href={base} className="inline-flex items-center gap-1 text-[17px] font-medium text-ink">All Expenses <ChevronDown className="size-4 text-[#408dfb]" /></Link>
          {can(user, BOOKS_PERMISSION, "add") && (
            <Link href={`${base}/new`} title="New expense" className="inline-flex size-8 items-center justify-center rounded-md bg-[#408dfb] text-white hover:bg-[#2f7ae5]"><Plus className="size-4" /></Link>
          )}
        </div>
        <ul className="flex-1 overflow-y-auto">
          {rows.map((x) => (
            <li key={x.id}>
              <Link href={`${base}/${x.id}${sp.page ? `?page=${sp.page}` : ""}`} className={cn("block border-b border-[#f0f0f4] px-4 py-3 hover:bg-[#f7f9fc]", String(x.id) === String(e.id) && "bg-[#eef1f8]")}>
                <div className="flex justify-between gap-2">
                  <span className="truncate text-[14px] text-ink">{x.expenseAccountName ?? x.expenseAccountCode}</span>
                  <span className="whitespace-nowrap text-[14px] tabular-nums text-ink">{rupee(x.total)}</span>
                </div>
                <div className="mt-1 text-[13px] text-[#6c718a]">{formatDate(x.date)}{x.vendorName ? <> <span className="mx-1">•</span> {x.vendorName}</> : null}</div>
                {x.status === "void" && <div className="mt-1 text-[11px] font-semibold uppercase text-[#6c718a]">Void</div>}
              </Link>
            </li>
          ))}
          {rows.length === 0 && <li className="px-4 py-6 text-sm text-ink-muted">No expenses.</li>}
        </ul>
        {list.ok && list.data.total > list.data.limit && (
          <div className="flex justify-between border-t border-[#ebeaf2] px-4 py-2 text-xs">
            {list.data.page > 1 ? <Link href={`${base}/${e.id}?page=${list.data.page - 1}`} className={blue}>‹ Previous</Link> : <span />}
            <span className="text-ink-soft">{list.data.total} expenses</span>
            {list.data.page * list.data.limit < list.data.total ? <Link href={`${base}/${e.id}?page=${list.data.page + 1}`} className={blue}>Next ›</Link> : <span />}
          </div>
        )}
      </aside>

      {/* details */}
      <section className="min-w-0 flex-1">
        <div className="flex items-center justify-between border-b border-[#ebeaf2] px-6 py-3">
          <h1 className="text-[20px] font-medium text-ink">Expense Details</h1>
          <Link href={base} title="Close" className="text-[#d6475d]"><X className="size-5" /></Link>
        </div>
        <div className="flex flex-wrap items-center border-b border-[#ebeaf2] bg-[#fafafc]">
          {live && can(user, BOOKS_PERMISSION, "edit") && <Link href={`${base}/${e.id}/edit`} className={tool}><Pencil className="size-3.5" />Edit</Link>}
          {live && can(user, BOOKS_PERMISSION, "add") && (
            <span className="border-r border-[#ebeaf2] px-2"><MakeRecurringButton kind="expense" templateId={e.id} defaultName={e.vendorName ? `${e.vendorName} expense` : (e.expenseAccountName ?? "Expense")} /></span>
          )}
          {e.journalId && (
            <details className="relative border-r border-[#ebeaf2]">
              <summary className={cn(tool, "cursor-pointer list-none border-r-0")}><Printer className="size-3.5" />PDF/Print <ChevronDown className="size-3.5" /></summary>
              <div className="absolute left-0 z-40 mt-1 w-40 rounded-md border border-line bg-white py-1 shadow-lg">
                <a href={invoiceHref({ docKey: `journal:${e.journalId}` })} target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">View</a>
                <a href={invoiceHref({ docKey: `journal:${e.journalId}` }, true)} target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">Download PDF</a>
              </div>
            </details>
          )}
          {can(user, BOOKS_PERMISSION, "add") && <Link href={`${base}/new?clone=${e.id}`} className={tool}>Clone</Link>}
          {live && can(user, BOOKS_PERMISSION, "delete") && <span className="px-2"><VoidButton kind="expense" id={e.id} /></span>}
        </div>

        <div className="px-6 py-6">
          <div className="mb-6">
            <div className={k}>Expense Amount</div>
            <div className="mt-1"><span className="text-[22px] tabular-nums text-[#d6475d]">{rupee(e.total)}</span> <span className="text-xs text-ink-soft">on {formatDate(e.date)}</span></div>
            <div className="mt-1 text-[13px] uppercase text-ink">{live ? "Non-billable" : "Void"}{e.reverseCharge ? " · Reverse charge" : ""}{e.version > 1 ? ` · Edited v${e.version}` : ""}</div>
          </div>
          <div className="mb-6"><span className="inline-block bg-[#c9e6f5] px-4 py-1 text-[13px] text-ink">{e.expenseAccountName ?? e.expenseAccountCode}</span></div>
          <OriginalInvoices journalId={e.journalId} user={user} className="mb-6" />
          <div className="mb-6"><RecordAttachments entity="expense" id={e.id} attachments={(await getAttachments("expense", e.id, user)).data ?? []} canEdit={live && can(user, BOOKS_PERMISSION, "edit")} /></div>

          <div className="max-w-xl">
            <Fact label="Paid Through">{e.paidThroughName ?? e.paidThroughCode}</Fact>
            <Fact label="Paid To">{e.vendorId ? <Link href={`${PURCHASES}/vendors/${e.vendorId}`} className={blue}>{e.vendorName}</Link> : null}</Fact>
            <Fact label="Invoice#">{e.invoiceNo}</Fact>
            <Fact label="GST Treatment">{TREATMENT_LABEL[e.gstTreatment] ?? e.gstTreatment}</Fact>
            <Fact label="Source of Supply">{e.sourceState}</Fact>
            <Fact label="Destination of Supply">{e.destinationState}</Fact>
            <Fact label={e.expenseType === "goods" ? "HSN Code" : "SAC"}>{e.hsnSac}</Fact>
            {tax > 0 && (
              <Fact label="Tax">
                {rupee(e.taxable)} + {[e.cgst > 0 && `CGST ${rupee(e.cgst)}`, e.sgst > 0 && `SGST ${rupee(e.sgst)}`, e.igst > 0 && `IGST ${rupee(e.igst)}`].filter(Boolean).join(" + ")} ({e.gstRate}%, {e.amountIs === "exclusive" ? "tax exclusive" : "tax inclusive"})
              </Fact>
            )}
            {e.notes && <p className="mb-6 text-[14px] font-semibold leading-6 text-[#4b5068]">{e.notes}</p>}
          </div>

          {/* journal */}
          <div className="mt-8">
            <div className="border-b border-[#ebeaf2]"><span className="inline-block border-b-2 border-[#408dfb] px-4 pb-2 text-[14px] font-medium text-ink">Journal</span></div>
            {!j ? <p className="py-4 text-sm text-ink-muted">{e.journalId ? "Could not load the journal." : "No journal posted."}</p> : (
              <div className="py-4">
                <div className="mb-1 text-xs text-ink-soft">Amount is displayed in your base currency <span className="ml-1 rounded bg-[#1f9d55] px-1 text-[10px] font-semibold text-white">INR</span></div>
                <div className="mb-3 flex items-baseline justify-between">
                  <h3 className="text-[17px] font-medium text-ink">Expense - {formatDate(j.entryDate ?? e.date)}</h3>
                  <Link href={`${BOOKS}/journals/${j.id}`} className={cn(blue, "text-xs")}>{j.journalNo ?? `#${j.id}`}</Link>
                </div>
                <table className="w-full border-collapse text-sm">
                  <thead className="bg-[#f9f9fb]">
                    <tr className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6c718a]">
                      <th className="px-3 py-2 text-left">Account</th><th className="px-3 py-2 text-right">Debit</th><th className="px-3 py-2 text-right">Credit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {j.lines.map((l, i) => (
                      <tr key={l.id ?? i} className="border-b border-[#f0f0f4]">
                        <td className="px-3 py-2">{l.accountName ?? l.accountCode}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{l.debit ? money(l.debit) : "0.00"}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{l.credit ? money(l.credit) : "0.00"}</td>
                      </tr>
                    ))}
                    <tr className="font-semibold">
                      <td className="px-3 py-2" />
                      <td className="px-3 py-2 text-right tabular-nums">{money(j.lines.reduce((s, l) => s + l.debit, 0))}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{money(j.lines.reduce((s, l) => s + l.credit, 0))}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mt-6">
            <div className="mb-2 text-[13px] font-medium text-ink">History</div>
            <HistoryList result={history} />
          </div>
          {e.createdBy && <p className="mt-4 text-xs text-ink-muted">Recorded by {e.createdBy}{e.createdAt ? ` on ${formatDate(e.createdAt)}` : ""}</p>}
        </div>
      </section>
    </div>
  );
}
