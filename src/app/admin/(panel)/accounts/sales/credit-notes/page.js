import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getSalesDocs, SALES_SOURCES } from "@/lib/services/admin/finance-sales";
import { PageHeader } from "@/components/ui/page";
import { ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { SALES } from "@/components/admin/finance/sales/sales-parts";
import { SalesDocList } from "@/components/admin/finance/sales/sales-doc-list";

export const metadata = { title: "Credit Notes" };

export default async function CreditNotesPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Credit Notes" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const result = await getSalesDocs("credit_note", sp, user);
  return (
    <>
      <PageHeader title="Credit Notes"
        description="Credit notes reduce an invoice: the ads module issues them when an ad order is cancelled or refunded; offline ones can be raised here. Each posts the reverse of its invoice."
        actions={can(user, BOOKS_PERMISSION, "add") && <ButtonLink href={`${SALES}/credit-notes/new`} variant="primary">+ Credit note</ButtonLink>} />
      <SalesDocList result={result} sp={sp} base={`${SALES}/credit-notes`} sources={SALES_SOURCES.filter((s) => s !== "bal_service")} statuses={["all", "open", "void"]} empty="No credit notes." />
    </>
  );
}
