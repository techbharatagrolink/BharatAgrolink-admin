import { checkPermission } from "@/lib/auth/session";
import { getSalesDoc, getSalesMeta } from "@/lib/services/admin/finance-sales";
import { getPurchaseMeta } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { SALES } from "@/components/admin/finance/sales/sales-parts";
import { AdInvoiceForm } from "@/components/admin/finance/sales/sales-forms";

export const metadata = { title: "New Ad Invoice" };

export default async function NewInvoicePage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "add");
  if (!allowed) return (<><PageHeader title="New Ad Invoice" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const [meta, pmeta, src] = await Promise.all([getSalesMeta(user), getPurchaseMeta(user), Number(sp.clone) > 0 ? getSalesDoc(sp.clone, user) : null]);
  const c = src?.ok ? src.data : null;
  // Zoho "Clone": a new invoice with the same customer, amounts and text, dated today
  const initial = c ? {
    customerId: c.customerId ? String(c.customerId) : "", customerName: c.customerId ? "" : c.customer, placeOfSupply: c.placeOfSupply ?? "",
    taxable: String(c.taxable), gstRate: String(c.taxable ? Math.round(((c.cgst + c.sgst + c.igst) / c.taxable) * 100) : 18),
    description: c.description ?? "", notes: c.notes ?? "",
  } : null;
  return (
    <>
      <PageHeader title={c ? `New Ad Invoice (clone of ${c.no})` : "New Ad Invoice"} description="For a banner ad sold outside the app (paid by UPI / bank). Numbered BAL/AD/YY-YY/nnn after the last one." />
      <Card className="p-4">
        {!meta.ok ? <Notice tone="warning">{meta.message}</Notice>
          : <AdInvoiceForm customers={meta.data.customers} states={pmeta.ok ? pmeta.data.states : []} base={`${SALES}/invoices`} initial={initial} />}
      </Card>
    </>
  );
}
