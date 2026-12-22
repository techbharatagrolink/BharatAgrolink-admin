import { checkPermission } from "@/lib/auth/session";
import { lastMonthIst } from "@/lib/services/admin/finance-books";
import { PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { Gstr2bReconcile } from "@/components/admin/finance/books/gst-parts";

export const metadata = { title: "GSTR-2B Reconciliation" };

export default async function Gstr2bPage() {
  const { allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="GSTR-2B Reconciliation" /><PermissionDenied module="Books" /></>);
  return (
    <>
      <PageHeader
        title="GSTR-2B Reconciliation"
        description="Upload the month's GSTR-2B JSON from the GST portal. Each provider invoice is matched with our bills, expenses and vendor credits by GSTIN and invoice number (books from 6 months back are searched)."
      />
      <Card><Gstr2bReconcile defaultMonth={lastMonthIst()} /></Card>
    </>
  );
}
