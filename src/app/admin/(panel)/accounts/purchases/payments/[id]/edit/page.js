import { notFound } from "next/navigation";
import { checkPermission } from "@/lib/auth/session";
import { getPurchaseMeta, getVendorPayment } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { PaymentForm } from "@/components/admin/finance/purchases/purchase-forms";

export const metadata = { title: "Edit Payment" };

export default async function EditPaymentPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "edit");
  if (!allowed) return (<><PageHeader title="Edit Payment" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  if (!(Number(id) > 0)) notFound();
  const [meta, result] = await Promise.all([getPurchaseMeta(user), getVendorPayment(id, user)]);
  const failed = [meta, result].find((r) => !r.ok);
  const p = result.ok ? result.data : null;
  return (
    <>
      <PageHeader title={p ? `Edit Payment ${p.paymentNo}` : "Edit Payment"} />
      {failed ? <Notice tone="warning">{failed.message}</Notice>
        : p.status === "void" ? <Notice tone="warning">This payment is void and cannot be edited.</Notice>
          : <PaymentForm meta={meta.data} vendors={[]} bills={[]} payment={p} />}
    </>
  );
}
