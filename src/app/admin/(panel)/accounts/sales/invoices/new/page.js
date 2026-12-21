import { checkPermission } from "@/lib/auth/session";
import { getSalesMeta } from "@/lib/services/admin/finance-sales";
import { getPurchaseMeta } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { SALES } from "@/components/admin/finance/sales/sales-parts";
import { AdInvoiceForm } from "@/components/admin/finance/sales/sales-forms";

export const metadata = { title: "New Ad Invoice" };

export default async function NewInvoicePage() {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "add");
  if (!allowed) return (<><PageHeader title="New Ad Invoice" /><PermissionDenied module="Accounts" /></>);
  const [meta, pmeta] = await Promise.all([getSalesMeta(user), getPurchaseMeta(user)]);
  return (
    <>
      <PageHeader title="New Ad Invoice" description="For a banner ad sold outside the app (paid by UPI / bank). Numbered BAL/AD/YY-YY/nnn after the last one." />
      <Card className="p-4">
        {!meta.ok ? <Notice tone="warning">{meta.message}</Notice>
          : <AdInvoiceForm customers={meta.data.customers} states={pmeta.ok ? pmeta.data.states : []} base={`${SALES}/invoices`} />}
      </Card>
    </>
  );
}
