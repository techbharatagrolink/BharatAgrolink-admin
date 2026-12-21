import { checkPermission } from "@/lib/auth/session";
import { getItems } from "@/lib/services/admin/finance-books";
import { getBill, getPurchaseMeta, getVendors } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { BillForm } from "@/components/admin/finance/purchases/purchase-forms";

export const metadata = { title: "Edit Bill" };

export default async function EditBillPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "edit");
  if (!allowed) return (<><PageHeader title="Edit Bill" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  const [meta, vendors, items, bill] = await Promise.all([getPurchaseMeta(user), getVendors({ status: "all" }, user), getItems({ filter: "purchases" }, user), getBill(id, user)]);
  const failed = [meta, vendors, bill].find((r) => !r.ok);
  let blocked = null;
  if (!failed && bill.data.status === "void") blocked = "A void bill cannot be edited.";
  else if (!failed && bill.data.paid > 0) blocked = "This bill has payments against it. Void those payments first, then edit the bill.";
  return (
    <>
      <PageHeader title={bill.ok ? `Edit Bill ${bill.data.billNo}` : "Edit Bill"} description="Saving reverses the old entry and posts a new one." />
      {failed ? <Notice tone="warning">{failed.message}</Notice> : blocked ? <Notice tone="warning">{blocked}</Notice> : (
        <BillForm bill={bill.data} meta={meta.data} vendors={vendors.data ?? []} items={items.ok ? items.data ?? [] : []} />
      )}
    </>
  );
}
