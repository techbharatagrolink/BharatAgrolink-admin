import { checkPermission } from "@/lib/auth/session";
import { getSalesDocs } from "@/lib/services/admin/finance-sales";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { ReceiptForm } from "@/components/admin/finance/sales/sales-forms";

export const metadata = { title: "Record Payment" };

export default async function NewReceiptPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "add");
  if (!allowed) return (<><PageHeader title="Record Payment" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const [open, partial] = await Promise.all([
    getSalesDocs("invoice", { status: "open", source: "offline" }, user),
    getSalesDocs("invoice", { status: "partial", source: "offline" }, user),
  ]);
  const invoices = [...(open.ok ? open.data.rows : []), ...(partial.ok ? partial.data.rows : [])];
  return (
    <>
      <PageHeader title="Record Payment" description="Money an advertiser paid against an ad invoice. Payouts and Razorpay payments are recorded by themselves." />
      <Card className="p-4">
        {!open.ok ? <Notice tone="warning">{open.message}</Notice>
          : invoices.length === 0 ? <Notice tone="info">No unpaid ad invoices.</Notice>
          : <ReceiptForm invoices={invoices} docId={sp.docId} />}
      </Card>
    </>
  );
}
