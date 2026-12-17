import { checkPermission } from "@/lib/auth/session";
import { getSalesMeta } from "@/lib/services/admin/finance-sales";
import { getPurchaseMeta } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { SALES } from "@/components/admin/finance/sales/sales-parts";
import { AdInvoiceForm } from "@/components/admin/finance/sales/sales-forms";

export const metadata = { title: "New Credit Note" };

export default async function NewCreditNotePage() {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "add");
  if (!allowed) return (<><PageHeader title="New Credit Note" /><PermissionDenied module="Accounts" /></>);
  const [meta, pmeta] = await Promise.all([getSalesMeta(user), getPurchaseMeta(user)]);
  return (
    <>
      <PageHeader title="New Credit Note" description="Reduces an offline ad invoice; posts the reverse of the invoice entry." />
      <Card className="p-4">
        {!meta.ok ? <Notice tone="warning">{meta.message}</Notice>
          : <AdInvoiceForm customers={meta.data.customers} states={pmeta.ok ? pmeta.data.states : []} docType="credit_note" base={`${SALES}/invoices`} />}
      </Card>
    </>
  );
}
