import Link from "next/link";
import { notFound } from "next/navigation";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getSalesDoc } from "@/lib/services/admin/finance-sales";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS_PERMISSION, BooksTable, invoiceHref, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { Field, JournalLink, rupee } from "@/components/admin/finance/purchases/purchase-parts";
import { SALES, SalesStatus, SourceBadge } from "@/components/admin/finance/sales/sales-parts";
import { VoidSalesButton } from "@/components/admin/finance/sales/sales-forms";

export const metadata = { title: "Invoice" };

export default async function InvoicePage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Invoice" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  if (!(Number(id) > 0)) notFound();
  const result = await getSalesDoc(id, user);
  if (!result.ok) return (<><PageHeader title="Invoice" /><Notice tone="warning">{result.message}</Notice></>);
  const d = result.data;
  const title = `${d.type === "credit_note" ? "Credit Note" : "Invoice"} ${d.no}`;
  const offline = d.source === "offline" && d.status !== "void";

  return (
    <>
      <PageHeader title={title} description={d.description}
        actions={<div className="flex gap-2">
          {d.status !== "void" && <a href={invoiceHref({ docKey: `sales:${d.id}` })} target="_blank" rel="noopener noreferrer" className={buttonClasses()}>View invoice</a>}
          {d.status !== "void" && <a href={invoiceHref({ docKey: `sales:${d.id}` }, true)} target="_blank" rel="noopener noreferrer" className={buttonClasses()}>Download invoice</a>}
          {offline && d.type === "invoice" && d.due > 0 && can(user, BOOKS_PERMISSION, "add") && <ButtonLink href={`${SALES}/payments/new?docId=${d.id}`} variant="primary">Record payment</ButtonLink>}
          {offline && can(user, BOOKS_PERMISSION, "delete") && <VoidSalesButton kind="doc" id={d.id} />}
        </div>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2">
          <dl>
            <Field label="Customer">{d.customerId ? <Link href={`${SALES}/invoices?customerId=${d.customerId}`} className="text-brand-700 hover:underline">{d.customer}</Link> : d.customer}</Field>
            <Field label="GSTIN">{d.gstin}</Field>
            <Field label="Place of supply">{d.placeOfSupply}</Field>
            <Field label="Date">{formatDate(d.date)}</Field>
            <Field label="Source"><SourceBadge source={d.source} /></Field>
            <Field label="Status"><SalesStatus status={d.status} dueDate={d.dueDate} settledBy={d.settledBy} /></Field>
            <Field label="SAC">{d.sac}</Field>
            {d.refDocNo && <Field label="Against invoice">{d.refDocNo}</Field>}
            {d.lines > 1 && <Field label="Payout lines">{d.lines}</Field>}
            <Field label="Ledger entry">
              {d.settledBy === "payout"
                ? <span className="text-ink-soft">The service charge income and its GST were booked at delivery by the order rule; the seller payout deducts it, so this invoice posts nothing of its own.</span>
                : <JournalLink id={d.journal?.id} no={d.journal?.no} />}
            </Field>
            {d.payoutLines && <Field label="Payout lines"><Link href={d.payoutLines.link} className="text-brand-700 hover:underline">Open in Vendor payout items</Link></Field>}
            {d.notes && <Field label="Notes">{d.notes}</Field>}
          </dl>
        </Card>
        <Card className="p-4">
          <dl>
            <Field label="Taxable value">{rupee(d.taxable)}</Field>
            {d.cgst > 0 && <Field label="CGST">{rupee(d.cgst)}</Field>}
            {d.sgst > 0 && <Field label="SGST">{rupee(d.sgst)}</Field>}
            {d.igst > 0 && <Field label="IGST">{rupee(d.igst)}</Field>}
            <Field label="Total"><span className="font-semibold">{rupee(d.total)}</span></Field>
            <Field label="Received">{rupee(d.paid)}</Field>
            <Field label="Balance due"><span className="font-semibold">{rupee(d.due)}</span></Field>
          </dl>
        </Card>
      </div>
      <Card className="mt-4">
        <h2 className="px-4 pt-4 text-sm font-semibold text-ink">Payments</h2>
        <BooksTable>
          <thead><tr><th className={th}>Date</th><th className={th}>How</th><th className={th}>Reference</th><th className={th}>Entry</th><th className={thR}>Amount</th><th className={th} /></tr></thead>
          <tbody>
            {d.receipts.length === 0 && <tr><td colSpan={6} className={cn(td, "py-6 text-center text-ink-muted")}>{d.settledBy === "payout" ? "Not deducted yet: the payout of these lines is still pending." : "No payment yet."}</td></tr>}
            {d.receipts.map((r) => (
              <tr key={r.id}>
                <td className={td}>{formatDate(r.date)}</td>
                <td className={td}>{r.mode ?? ""}</td>
                <td className={td}>{r.reference ?? ""}</td>
                <td className={td}>{r.depositCode ? <JournalLink id={r.journal?.id} no={r.journal?.no} /> : <span className="text-xs text-ink-muted">In the payout entry</span>}</td>
                <td className={tdR}><Amount value={r.amount} /></td>
                <td className={td}>{r.source === "offline" && can(user, BOOKS_PERMISSION, "delete") && <VoidSalesButton kind="receipt" id={r.id} />}</td>
              </tr>
            ))}
          </tbody>
        </BooksTable>
      </Card>
    </>
  );
}
