import { checkPermission } from "@/lib/auth/session";
import { getItems } from "@/lib/services/admin/finance-books";
import { getBills, getPurchaseMeta, getVendors } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { BillForm } from "@/components/admin/finance/purchases/purchase-forms";

export const metadata = { title: "New Vendor Credit" };

/** ?billId=<id> starts from a bill (provider and lines copied). */
export default async function NewVendorCreditPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "add");
  if (!allowed) return (<><PageHeader title="New Vendor Credit" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const [meta, vendors, items, bills] = await Promise.all([
    getPurchaseMeta(user), getVendors({}, user), getItems({ filter: "purchases" }, user), getBills({ status: "all" }, user),
  ]);
  const failed = [meta, vendors].find((r) => !r.ok);
  const billList = bills.ok ? bills.data.rows.filter((b) => b.status !== "void") : [];
  const from = billList.find((b) => String(b.id) === String(sp.billId));
  const credit = from ? { vendorId: from.vendorId, billId: from.id, sourceState: from.sourceState } : null;
  return (
    <>
      <PageHeader title="New Vendor Credit" description="Saving posts Dr Sundry Creditors / Cr the cost account and the input GST." />
      {failed ? <Notice tone="warning">{failed.message}</Notice> : (
        <BillForm variant="credit" bill={credit} bills={billList} meta={meta.data} vendors={vendors.data ?? []} items={items.ok ? items.data ?? [] : []} />
      )}
    </>
  );
}
