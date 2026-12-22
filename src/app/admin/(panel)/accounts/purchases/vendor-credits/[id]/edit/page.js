import { checkPermission } from "@/lib/auth/session";
import { getItems } from "@/lib/services/admin/finance-books";
import { getBills, getPurchaseMeta, getVendorCredit, getVendors } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { BillForm } from "@/components/admin/finance/purchases/purchase-forms";

export const metadata = { title: "Edit Vendor Credit" };

export default async function EditVendorCreditPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "edit");
  if (!allowed) return (<><PageHeader title="Edit Vendor Credit" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  const [meta, vendors, items, credit, bills] = await Promise.all([
    getPurchaseMeta(user), getVendors({ status: "all" }, user), getItems({ filter: "purchases" }, user), getVendorCredit(id, user), getBills({ status: "all" }, user),
  ]);
  const failed = [meta, vendors, credit].find((r) => !r.ok);
  let blocked = null;
  if (!failed && credit.data.status === "void") blocked = "A void credit cannot be edited.";
  else if (!failed && credit.data.applied > 0) blocked = "This credit is set against a bill. Remove it from the bill first, then edit.";
  return (
    <>
      <PageHeader title={credit.ok ? `Edit Vendor Credit ${credit.data.creditNo}` : "Edit Vendor Credit"} description="Saving reverses the old entry and posts a new one." />
      {failed ? <Notice tone="warning">{failed.message}</Notice> : blocked ? <Notice tone="warning">{blocked}</Notice> : (
        <BillForm variant="credit" bill={credit.data} bills={bills.ok ? bills.data.rows.filter((b) => b.status !== "void") : []}
          meta={meta.data} vendors={vendors.data ?? []} items={items.ok ? items.data ?? [] : []} />
      )}
    </>
  );
}
