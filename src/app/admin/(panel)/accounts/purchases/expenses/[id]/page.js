import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getExpense, getPurchaseHistory } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { Field, HistoryList, JournalLink, PURCHASES, rupee } from "@/components/admin/finance/purchases/purchase-parts";
import { TREATMENT_LABEL, VoidButton } from "@/components/admin/finance/purchases/purchase-forms";
import { MakeRecurringButton } from "@/components/admin/finance/purchases/recurring-parts";

export const metadata = { title: "Expense" };

export default async function ExpensePage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Expense" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  const [result, history] = await Promise.all([getExpense(id, user), getPurchaseHistory("expense", id, user)]);
  if (!result.ok) return (<><PageHeader title="Expense" /><Notice tone="warning">{result.message}</Notice></>);
  const e = result.data;
  const live = e.status !== "void";
  const tax = e.cgst + e.sgst + e.igst;

  return (
    <>
      <div className="mb-2 text-sm"><Link href={`${PURCHASES}/expenses`} className="text-[#408dfb] hover:underline">← All Expenses</Link></div>
      <PageHeader
        title={`${e.expenseAccountName ?? e.expenseAccountCode} · ${rupee(e.total)}`}
        meta={<>{!live && <Badge tone="neutral">Void</Badge>}{e.reverseCharge && <Badge tone="warning">Reverse charge</Badge>}{e.version > 1 && <Badge tone="info">Edited v{e.version}</Badge>}</>}
        actions={(
          <div className="flex flex-wrap gap-2">
            {live && can(user, BOOKS_PERMISSION, "edit") && <ButtonLink href={`${PURCHASES}/expenses/${e.id}/edit`}>Edit</ButtonLink>}
            {can(user, BOOKS_PERMISSION, "add") && <ButtonLink href={`${PURCHASES}/expenses/new?clone=${e.id}`}>Clone</ButtonLink>}
            {live && can(user, BOOKS_PERMISSION, "add") && <MakeRecurringButton kind="expense" templateId={e.id} defaultName={e.vendorName ? `${e.vendorName} expense` : (e.expenseAccountName ?? "Expense")} />}
            {live && can(user, BOOKS_PERMISSION, "delete") && <VoidButton kind="expense" id={e.id} label="Void" />}
          </div>
        )}
      />
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card className="px-5 py-4">
          <dl>
            <Field label="Date">{formatDate(e.date)}</Field>
            <Field label="Expense account">{e.expenseAccountCode} · {e.expenseAccountName}</Field>
            <Field label="Paid through">{e.paidThroughCode} · {e.paidThroughName}</Field>
            <Field label="Vendor">{e.vendorId ? <Link href={`${PURCHASES}/vendors/${e.vendorId}`} className="text-[#408dfb] hover:underline">{e.vendorName}</Link> : null}</Field>
            <Field label="Invoice#">{e.invoiceNo}</Field>
            <Field label="Expense type">{e.expenseType === "goods" ? "Goods" : "Services"}{e.hsnSac ? ` · ${e.hsnSac}` : ""}</Field>
            <Field label="GST treatment">{TREATMENT_LABEL[e.gstTreatment] ?? e.gstTreatment}</Field>
            <Field label="Supply">{e.sourceState ?? "—"} → {e.destinationState ?? "—"}</Field>
            <Field label="Amount entered">{rupee(e.amount)} ({e.amountIs === "exclusive" ? "tax exclusive" : "tax inclusive"}) · GST {e.gstRate}%</Field>
            <Field label="Notes">{e.notes}</Field>
            <Field label="Ledger entry"><JournalLink id={e.journalId} no={e.journalNo} /></Field>
            <Field label="Recorded by">{e.createdBy}{e.createdAt ? ` · ${formatDate(e.createdAt)}` : ""}</Field>
          </dl>
        </Card>
        <div className="space-y-4">
          <Card className="px-5 py-4">
            <h3 className="mb-2 text-sm font-semibold text-ink">Amounts</h3>
            <dl>
              <Field label="Taxable">{rupee(e.taxable)}</Field>
              {e.cgst > 0 && <Field label="CGST">{rupee(e.cgst)}</Field>}
              {e.sgst > 0 && <Field label="SGST">{rupee(e.sgst)}</Field>}
              {e.igst > 0 && <Field label="IGST">{rupee(e.igst)}</Field>}
              {tax > 0 && e.reverseCharge && <p className="text-xs text-warning-ink">Tax is paid by us under reverse charge and claimed back as input.</p>}
              <Field label="Total paid"><strong>{rupee(e.total)}</strong></Field>
            </dl>
          </Card>
          <Card className="px-5 py-4">
            <h3 className="mb-2 text-sm font-semibold text-ink">History</h3>
            <HistoryList result={history} />
          </Card>
        </div>
      </div>
    </>
  );
}
