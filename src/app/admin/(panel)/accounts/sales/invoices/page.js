import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getSalesDocs, SALES_SOURCES, SALES_STATUSES } from "@/lib/services/admin/finance-sales";
import { PageHeader } from "@/components/ui/page";
import { ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { SALES } from "@/components/admin/finance/sales/sales-parts";
import { SalesDocList } from "@/components/admin/finance/sales/sales-doc-list";
import { RunSalesButton } from "@/components/admin/finance/sales/sales-forms";

export const metadata = { title: "Invoices" };

export default async function InvoicesPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Invoices" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const result = await getSalesDocs("invoice", sp, user);
  return (
    <>
      <PageHeader title="Invoices"
        description="BAL service charge invoices (one per seller per payout cycle, made from the payout lines and deducted from the payout) and banner ad invoices. Made by the system; ad invoices post Dr Sundry Debtors / Cr Banner Advertising Income + GST."
        actions={<div className="flex gap-2">{can(user, BOOKS_PERMISSION, "edit") && <RunSalesButton />}
          {can(user, BOOKS_PERMISSION, "add") && <ButtonLink href={`${SALES}/invoices/new`} variant="primary">+ Ad invoice</ButtonLink>}</div>} />
      <SalesDocList result={result} sp={sp} base={`${SALES}/invoices`} sources={SALES_SOURCES} statuses={SALES_STATUSES} empty="No invoices yet." />
    </>
  );
}
