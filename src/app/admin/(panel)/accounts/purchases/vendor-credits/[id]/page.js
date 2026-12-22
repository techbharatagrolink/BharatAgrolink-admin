import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getBills, getPurchaseHistory, getVendorCredit } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Button, ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { Amount, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { Field, HistoryList, JournalLink, PURCHASES, rupee, StatusBadge } from "@/components/admin/finance/purchases/purchase-parts";
import { VoidButton } from "@/components/admin/finance/purchases/purchase-forms";
import { ApplyCredit, RemoveApplication } from "@/components/admin/finance/purchases/credit-apply";

export const metadata = { title: "Vendor Credit" };

function Sum({ label, value, strong }) {
  return (
    <div className="flex justify-between py-1 text-sm">
      <span className={strong ? "font-semibold text-ink" : "text-ink-muted"}>{label}</span>
      <span className={strong ? "font-semibold tabular" : "tabular"}>{value}</span>
    </div>
  );
}

export default async function VendorCreditPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Vendor Credit" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  const [result, history] = await Promise.all([getVendorCredit(id, user), getPurchaseHistory("vendor_credit", id, user)]);
  if (!result.ok) return (<><PageHeader title="Vendor Credit" /><Notice tone="warning">{result.message}</Notice></>);
  const c = result.data;
  const live = c.status !== "void";
  const canEdit = can(user, BOOKS_PERMISSION, "edit");
  const unpaid = live && c.balance > 0 && canEdit ? await getBills({ status: "unpaid", vendorId: String(c.vendorId) }, user) : null;

  return (
    <>
      <div className="mb-2 text-sm"><Link href={`${PURCHASES}/vendor-credits`} className="text-[#408dfb] hover:underline">← All Vendor Credits</Link></div>
      <PageHeader
        title={`Vendor Credit ${c.creditNo}`}
        description={c.subject ?? undefined}
        meta={<StatusBadge status={c.status} />}
        actions={(
          <div className="flex flex-wrap gap-2">
            {live && canEdit && (c.applied > 0
              ? <Button variant="secondary" size="sm" disabled title="Remove it from its bills first">Edit</Button>
              : <ButtonLink href={`${PURCHASES}/vendor-credits/${c.id}/edit`}>Edit</ButtonLink>)}
            {live && can(user, BOOKS_PERMISSION, "delete") && <VoidButton kind="credit" id={c.id} disabledReason={c.applied > 0 ? "Remove it from its bills first." : undefined} />}
          </div>
        )}
      />
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-4">
          <Card className="px-5 py-4">
            <dl className="grid gap-x-8 md:grid-cols-2">
              <Field label="Provider"><Link href={`${PURCHASES}/vendors/${c.vendorId}`} className="text-[#408dfb] hover:underline">{c.vendorName}</Link></Field>
              <Field label="GSTIN">{c.gstin}</Field>
              <Field label="Credit note date">{formatDate(c.date)}</Field>
              <Field label="Against bill">{c.billId ? <Link href={`${PURCHASES}/bills/${c.billId}`} className="text-[#408dfb] hover:underline">{c.billNo}</Link> : "—"}</Field>
              <Field label="Supply">{c.sourceState ?? "—"} → {c.destinationState ?? "—"}</Field>
              <Field label="Ledger entry"><JournalLink id={c.journalId} no={c.journalNo} /></Field>
              <Field label="Recorded by">{c.createdBy}</Field>
            </dl>
          </Card>
          <Card>
            <BooksTable>
              <thead>
                <tr><th className={th}>Item &amp; description</th><th className={th}>Account</th><th className={thR}>Qty</th><th className={thR}>Rate</th><th className={thR}>GST</th><th className={thR}>Taxable</th></tr>
              </thead>
              <tbody>
                {(c.lines ?? []).map((l) => (
                  <tr key={l.lineNo}>
                    <td className={td}><div className="font-medium">{l.itemName ?? l.description}</div>{l.hsnSac && <div className="text-xs text-ink-muted">HSN/SAC {l.hsnSac}</div>}</td>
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
          {c.notes && <Card className="px-5 py-4 text-sm"><span className="text-ink-muted">Notes: </span>{c.notes}</Card>}
        </div>
        <div className="space-y-4">
          <Card className="px-5 py-4">
            <Sum label="Sub total" value={rupee(c.subTotal)} />
            {c.discount > 0 && <Sum label="Discount" value={`− ${rupee(c.discount)}`} />}
            {c.cgst > 0 && <Sum label="CGST" value={rupee(c.cgst)} />}
            {c.sgst > 0 && <Sum label="SGST" value={rupee(c.sgst)} />}
            {c.igst > 0 && <Sum label="IGST" value={rupee(c.igst)} />}
            <Sum label="Total credit" value={rupee(c.total)} strong />
            <Sum label="Set against bills" value={`− ${rupee(c.applied)}`} />
            <Sum label="Credit left" value={rupee(live ? c.balance : 0)} strong />
          </Card>
          <Card className="px-5 py-4">
            <h3 className="mb-2 text-sm font-semibold text-ink">Set against bills</h3>
            {(c.bills ?? []).length === 0 ? <p className="text-sm text-ink-muted">Not used yet.</p> : (
              <ul className="space-y-1 text-sm">
                {c.bills.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-2">
                    <Link href={`${PURCHASES}/bills/${b.billId}`} className="text-[#408dfb] hover:underline">{b.billNo} · {formatDate(b.date)}</Link>
                    <span className="flex items-center gap-1"><span className="tabular">{rupee(b.amount)}</span>{canEdit && live && <RemoveApplication creditId={c.id} applicationId={b.id} />}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {unpaid && (
            <Card className="px-5 py-4">
              <h3 className="mb-2 text-sm font-semibold text-ink">Apply to bills</h3>
              {unpaid.ok ? <ApplyCredit creditId={c.id} balance={c.balance} bills={unpaid.data.rows.filter((b) => b.balanceDue > 0)} /> : <Notice tone="warning">{unpaid.message}</Notice>}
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
