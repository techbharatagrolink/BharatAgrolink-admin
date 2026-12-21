import { checkPermission } from "@/lib/auth/session";
import { getItems } from "@/lib/services/admin/finance-books";
import { getBill, getPurchaseMeta, getVendors } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { BillForm } from "@/components/admin/finance/purchases/purchase-forms";

export const metadata = { title: "New Bill" };

/** ?vendorId=<id> picks the vendor; ?clone=<id> copies a bill's lines. */
export default async function NewBillPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "add");
  if (!allowed) return (<><PageHeader title="New Bill" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const cloneId = Number.parseInt(sp.clone, 10) || 0;
  const [meta, vendors, items, source] = await Promise.all([
    getPurchaseMeta(user), getVendors({}, user), getItems({ filter: "purchases" }, user), cloneId ? getBill(cloneId, user) : null,
  ]);
  const failed = [meta, vendors].find((r) => !r.ok);
  const list = vendors.ok ? vendors.data ?? [] : [];
  let bill = null;
  if (source?.ok) bill = { ...source.data, id: undefined, billNo: "", billDate: undefined, dueDate: "" };
  else {
    const v = list.find((x) => String(x.id) === String(sp.vendorId));
    if (v) bill = { vendorId: v.id, sourceState: v.sourceState, paymentTermsDays: v.paymentTermsDays, tdsSection: v.tdsSection, tdsRate: v.tdsRate };
  }
  return (
    <>
      <PageHeader title="New Bill" />
      {failed ? <Notice tone="warning">{failed.message}</Notice> : (
        <BillForm bill={bill} meta={meta.data} vendors={list} items={items.ok ? items.data ?? [] : []} />
      )}
    </>
  );
}
