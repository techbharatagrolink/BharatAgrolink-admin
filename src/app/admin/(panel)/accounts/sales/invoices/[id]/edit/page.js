import Link from "next/link";
import { notFound } from "next/navigation";
import { checkPermission } from "@/lib/auth/session";
import { getSalesDoc, getSalesMeta } from "@/lib/services/admin/finance-sales";
import { getPurchaseMeta } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { SALES } from "@/components/admin/finance/sales/sales-parts";
import { AdInvoiceForm } from "@/components/admin/finance/sales/sales-forms";

export const metadata = { title: "Edit Invoice" };

/* Edit an offline ad invoice / credit note. System documents (BAL service charge, app banner ads) follow their source. */
export default async function EditInvoicePage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "edit");
  if (!allowed) return (<><PageHeader title="Edit Invoice" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  if (!(Number(id) > 0)) notFound();
  const [res, meta, pmeta] = await Promise.all([getSalesDoc(id, user), getSalesMeta(user), getPurchaseMeta(user)]);
  if (!res.ok) return (<><PageHeader title="Edit Invoice" /><Notice tone="warning">{res.message}</Notice></>);
  const d = res.data;
  const back = `${SALES}/invoices/${d.id}`;
  if (d.source !== "offline" || d.status === "void") {
    return (
      <>
        <PageHeader title={`Edit ${d.no}`} />
        <Notice tone="info">
          {d.status === "void" ? "This document is void." : d.source === "bal_service"
            ? "This BAL service charge invoice is made from the seller payout lines; change the payout lines and it follows them."
            : "This invoice comes from the ads module; change the ad booking and it follows."}{" "}
          <Link href={back} className="font-semibold underline">Back to the invoice</Link>
        </Notice>
      </>
    );
  }
  const initial = {
    customerId: d.customerId ? String(d.customerId) : "", customerName: d.customerId ? "" : d.customer, placeOfSupply: d.placeOfSupply ?? "",
    date: d.date, dueDate: d.dueDate ?? "", taxable: String(d.taxable), gstRate: String(d.taxable ? Math.round(((d.cgst + d.sgst + d.igst) / d.taxable) * 100) : 18),
    description: d.description ?? "", refDocNo: d.refDocNo ?? "", notes: d.notes ?? "", docNo: d.no,
  };
  return (
    <>
      <PageHeader title={`Edit ${d.type === "credit_note" ? "Credit Note" : "Invoice"}`} description={`${d.no} · Saving re-posts its entry: the old one is reversed and the new amounts posted.`}
        actions={<Link href={back} className="text-sm text-[#408dfb] hover:underline">Cancel</Link>} />
      <Card className="p-4">
        {!meta.ok ? <Notice tone="warning">{meta.message}</Notice>
          : <AdInvoiceForm customers={meta.data.customers} states={pmeta.ok ? pmeta.data.states : []} docType={d.type} base={`${SALES}/invoices`} initial={initial} editId={d.id} />}
      </Card>
    </>
  );
}
