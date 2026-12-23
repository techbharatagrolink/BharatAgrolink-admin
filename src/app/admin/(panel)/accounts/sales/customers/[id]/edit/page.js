import { notFound } from "next/navigation";
import { checkPermission } from "@/lib/auth/session";
import { getCustomer } from "@/lib/services/admin/finance-sales";
import { getPurchaseMeta } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { CustomerForm } from "@/components/admin/finance/sales/sales-tools";

export const metadata = { title: "Edit Customer" };

export default async function EditCustomerPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "edit");
  if (!allowed) return (<><PageHeader title="Edit Customer" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  if (!(Number(id) > 0)) notFound();
  const [res, pmeta] = await Promise.all([getCustomer(id, user), getPurchaseMeta(user)]);
  if (!res.ok) return (<><PageHeader title="Edit Customer" /><Notice tone="warning">{res.message}</Notice></>);
  return (
    <>
      <PageHeader title={`Edit ${res.data.name}`} />
      <Card className="p-5"><CustomerForm customer={res.data} states={pmeta.ok ? pmeta.data.states : []} /></Card>
    </>
  );
}
