import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getPurchaseHistory, getVendorPayment } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { Amount, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { Field, HistoryList, JournalLink, PURCHASES, rupee } from "@/components/admin/finance/purchases/purchase-parts";
import { VoidButton } from "@/components/admin/finance/purchases/purchase-forms";

export const metadata = { title: "Payment Made" };

export default async function PaymentPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Payment Made" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  const [result, history] = await Promise.all([getVendorPayment(id, user), getPurchaseHistory("vendor_payment", id, user)]);
  if (!result.ok) return (<><PageHeader title="Payment Made" /><Notice tone="warning">{result.message}</Notice></>);
  const p = result.data;
  const live = p.status !== "void";

  return (
    <>
      <div className="mb-2 text-sm"><Link href={`${PURCHASES}/payments`} className="text-brand-700 hover:underline">← All Payments Made</Link></div>
      <PageHeader
        title={`${p.paymentNo} · ${rupee(p.amount)}`}
        meta={!live && <Badge tone="neutral">Void</Badge>}
        actions={live && can(user, BOOKS_PERMISSION, "delete") && <VoidButton kind="payment" id={p.id} />}
      />
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-4">
          <Card className="px-5 py-4">
            <dl>
              <Field label="Vendor"><Link href={`${PURCHASES}/vendors/${p.vendorId}`} className="text-brand-700 hover:underline">{p.vendorName}</Link></Field>
              <Field label="Payment date">{formatDate(p.date)}</Field>
              <Field label="Mode">{p.mode}</Field>
              <Field label="Paid through">{p.paidThroughCode} · {p.paidThroughName}</Field>
              <Field label="Reference#">{p.reference}</Field>
              <Field label="Amount paid">{rupee(p.amount)}</Field>
              <Field label="Amount in excess">{rupee(p.unused)}{p.unused > 0 ? " (kept as vendor advance)" : ""}</Field>
              <Field label="Notes">{p.notes}</Field>
              <Field label="Ledger entry"><JournalLink id={p.journalId} no={p.journalNo} /></Field>
              <Field label="Recorded by">{p.createdBy}</Field>
            </dl>
          </Card>
          <Card>
            <h3 className="px-4 pt-3 text-sm font-semibold text-ink">Bills paid</h3>
            <BooksTable>
              <thead><tr><th className={th}>Bill date</th><th className={th}>Bill#</th><th className={thR}>Bill amount</th><th className={thR}>Payment</th></tr></thead>
              <tbody>
                {(p.bills ?? []).length === 0 && <tr><td colSpan={4} className={`${td} py-6 text-center text-ink-muted`}>Not applied to any bill (advance).</td></tr>}
                {(p.bills ?? []).map((b) => (
                  <tr key={b.id}>
                    <td className={td}>{formatDate(b.billDate)}</td>
                    <td className={td}><Link href={`${PURCHASES}/bills/${b.id}`} className="text-brand-700 hover:underline">{b.billNo}</Link></td>
                    <td className={tdR}><Amount value={b.payable} /></td>
                    <td className={tdR}><Amount value={b.amount} /></td>
                  </tr>
                ))}
              </tbody>
            </BooksTable>
          </Card>
        </div>
        <Card className="px-5 py-4">
          <h3 className="mb-2 text-sm font-semibold text-ink">History</h3>
          <HistoryList result={history} />
        </Card>
      </div>
    </>
  );
}
