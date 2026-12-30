import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getBill, getPurchaseHistory } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { Amount, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { Field, HistoryList, JournalLink, PURCHASES, rupee, StatusBadge } from "@/components/admin/finance/purchases/purchase-parts";
import { VoidButton } from "@/components/admin/finance/purchases/purchase-forms";
import { MakeRecurringButton } from "@/components/admin/finance/purchases/recurring-parts";
import { OriginalInvoices } from "@/components/admin/finance/purchases/original-invoices";
import { RecordAttachments } from "@/components/admin/finance/record-attachments";
import { getAttachments } from "@/lib/services/admin/finance-banking";

export const metadata = { title: "Bill" };

function Sum({ label, value, strong }) {
  return (
    <div className="flex justify-between py-1 text-sm">
      <span className={strong ? "font-semibold text-ink" : "text-ink-muted"}>{label}</span>
      <span className={strong ? "font-semibold tabular" : "tabular"}>{value}</span>
    </div>
  );
}

export default async function BillPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Bill" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  const [result, history, files] = await Promise.all([getBill(id, user), getPurchaseHistory("bill", id, user), getAttachments("bill", id, user)]);
  if (!result.ok) return (<><PageHeader title="Bill" /><Notice tone="warning">{result.message}</Notice></>);
  const b = result.data;
  const live = b.status !== "void";
  const canEdit = can(user, BOOKS_PERMISSION, "edit");

  return (
    <>
      <div className="mb-2 text-sm"><Link href={`${PURCHASES}/bills`} className="text-[#408dfb] hover:underline">← All Bills</Link></div>
      <PageHeader
        title={`Bill ${b.billNo}`}
        description={b.subject ?? undefined}
        meta={<StatusBadge status={b.status} dueDate={b.dueDate} />}
        actions={(
          <div className="flex flex-wrap gap-2">
            {live && canEdit && <ButtonLink href={`${PURCHASES}/bills/${b.id}/edit`}>Edit</ButtonLink>}
            {can(user, BOOKS_PERMISSION, "add") && <ButtonLink href={`${PURCHASES}/bills/new?clone=${b.id}`}>Clone</ButtonLink>}
            {live && can(user, BOOKS_PERMISSION, "add") && <MakeRecurringButton kind="bill" templateId={b.id} defaultName={`${b.vendorName} bill`} />}
            {live && b.balanceDue > 0 && can(user, BOOKS_PERMISSION, "add") && <ButtonLink href={`${PURCHASES}/vendor-credits/new?billId=${b.id}`}>Vendor Credit</ButtonLink>}
            {live && can(user, BOOKS_PERMISSION, "delete") && <VoidButton kind="bill" id={b.id} paidNote={b.paid > 0 || b.creditsApplied > 0} />}
            {live && b.balanceDue > 0 && can(user, BOOKS_PERMISSION, "add") && (
              <ButtonLink href={`${PURCHASES}/payments/new?vendorId=${b.vendorId}`} variant="primary">Record Payment</ButtonLink>
            )}
          </div>
        )}
      />
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-4">
          <Card className="px-5 py-4">
            <dl className="grid gap-x-8 md:grid-cols-2">
              <Field label="Vendor"><Link href={`${PURCHASES}/vendors/${b.vendorId}`} className="text-[#408dfb] hover:underline">{b.vendorName}</Link></Field>
              <Field label="Order / Ref#">{b.orderNo}</Field>
              <Field label="Bill date">{formatDate(b.billDate)}</Field>
              <Field label="Due date">{formatDate(b.dueDate)}{b.paymentTermsDays ? ` (Net ${b.paymentTermsDays})` : ""}</Field>
              <Field label="Supply">{b.sourceState ?? "—"} → {b.destinationState ?? "—"}</Field>
              <Field label="Reverse charge">{b.reverseCharge ? "Yes" : "No"}</Field>
              <Field label="Ledger entry"><JournalLink id={b.journalId} no={b.journalNo} /></Field>
              <Field label="Recorded by">{b.createdBy}</Field>
            </dl>
            <OriginalInvoices journalId={b.journalId} user={user} className="mt-4" />
            <div className="mt-4"><RecordAttachments entity="bill" id={b.id} attachments={files.ok ? files.data ?? [] : []} canEdit={live && canEdit} /></div>
          </Card>
          <Card>
            <BooksTable>
              <thead>
                <tr><th className={th}>Item &amp; description</th><th className={th}>Account</th><th className={thR}>Qty</th><th className={thR}>Rate</th><th className={thR}>GST</th><th className={thR}>Taxable</th></tr>
              </thead>
              <tbody>
                {(b.lines ?? []).map((l) => (
                  <tr key={l.lineNo}>
                    <td className={td}>
                      <div className="font-medium">{l.itemName ?? l.description}</div>
                      {l.itemName && l.description && <div className="text-xs text-ink-muted">{l.description}</div>}
                      {l.hsnSac && <div className="text-xs text-ink-muted">HSN/SAC {l.hsnSac}</div>}
                    </td>
                    <td className={td}>{l.accountCode} · {l.accountName}</td>
                    <td className={tdR}>{l.quantity}</td>
                    <td className={tdR}><Amount value={l.rate} /></td>
                    <td className={tdR}>{l.gstRate}%</td>
                    <td className={tdR}><Amount value={l.taxable} /></td>
                  </tr>
                ))}
              </tbody>
            </BooksTable>
          </Card>
          {b.notes && <Card className="px-5 py-4 text-sm"><span className="text-ink-muted">Notes: </span>{b.notes}</Card>}
        </div>
        <div className="space-y-4">
          <Card className="px-5 py-4">
            <Sum label="Sub total" value={rupee(b.subTotal)} />
            {b.discount > 0 && <Sum label="Discount" value={`− ${rupee(b.discount)}`} />}
            {b.cgst > 0 && <Sum label="CGST" value={rupee(b.cgst)} />}
            {b.sgst > 0 && <Sum label="SGST" value={rupee(b.sgst)} />}
            {b.igst > 0 && <Sum label="IGST" value={rupee(b.igst)} />}
            {b.adjustment !== 0 && <Sum label="Adjustment" value={rupee(b.adjustment)} />}
            <Sum label="Total" value={rupee(b.total)} strong />
            {b.tdsAmount > 0 && <Sum label={`TDS ${b.tdsSection ?? ""} @ ${b.tdsRate}%`} value={`− ${rupee(b.tdsAmount)}`} />}
            <Sum label="Payable to vendor" value={rupee(b.payable)} strong />
            <Sum label="Payments made" value={`− ${rupee(b.paid)}`} />
            {b.creditsApplied > 0 && <Sum label="Credits applied" value={`− ${rupee(b.creditsApplied)}`} />}
            <Sum label="Balance due" value={rupee(live ? b.balanceDue : 0)} strong />
            {b.reverseCharge && <p className="mt-2 text-xs text-warning-ink">Reverse charge: GST is paid by us, not to the vendor.</p>}
          </Card>
          <Card className="px-5 py-4">
            <h3 className="mb-2 text-sm font-semibold text-ink">Payments</h3>
            {(b.payments ?? []).length === 0 ? <p className="text-sm text-ink-muted">No payments yet.</p> : (
              <ul className="space-y-1 text-sm">
                {b.payments.map((p) => (
                  <li key={p.id} className="flex justify-between">
                    <Link href={`${PURCHASES}/payments/${p.id}`} className="text-[#408dfb] hover:underline">{p.paymentNo} · {formatDate(p.date)}</Link>
                    <span className="tabular">{rupee(p.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {(b.credits ?? []).length > 0 && (
            <Card className="px-5 py-4">
              <h3 className="mb-2 text-sm font-semibold text-ink">Vendor credits applied</h3>
              <ul className="space-y-1 text-sm">
                {b.credits.map((c) => (
                  <li key={`${c.id}-${c.date}-${c.amount}`} className="flex justify-between">
                    <Link href={`${PURCHASES}/vendor-credits/${c.id}`} className="text-[#408dfb] hover:underline">{c.creditNo} · {formatDate(c.date)}</Link>
                    <span className="tabular">{rupee(c.amount)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card className="px-5 py-4">
            <h3 className="mb-2 text-sm font-semibold text-ink">History</h3>
            <HistoryList result={history} />
          </Card>
        </div>
      </div>
    </>
  );
}
