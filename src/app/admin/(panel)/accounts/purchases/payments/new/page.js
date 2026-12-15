import { checkPermission } from "@/lib/auth/session";
import { getBills, getPurchaseMeta, getVendors } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { PaymentForm } from "@/components/admin/finance/purchases/purchase-forms";

export const metadata = { title: "Record Payment" };

export default async function NewPaymentPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "add");
  if (!allowed) return (<><PageHeader title="Record Payment" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const vendorId = Number.parseInt(sp.vendorId, 10) || 0;
  const [meta, vendors, bills] = await Promise.all([
    getPurchaseMeta(user), getVendors({}, user), vendorId ? getBills({ status: "unpaid", vendorId }, user) : null,
  ]);
  const failed = [meta, vendors, bills].find((r) => r && !r.ok);
  return (
    <>
      <PageHeader title="Record Payment" description="Pay a vendor's bills. Any amount left over stays as an advance for later bills." />
      {failed ? <Notice tone="warning">{failed.message}</Notice> : (
        <PaymentForm key={vendorId} meta={meta.data} vendors={vendors.data ?? []} bills={bills?.data?.rows ?? []} vendorId={vendorId || undefined} />
      )}
    </>
  );
}
