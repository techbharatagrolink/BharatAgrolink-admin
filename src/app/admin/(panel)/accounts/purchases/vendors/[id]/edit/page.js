import { checkPermission } from "@/lib/auth/session";
import { getPurchaseMeta, getVendor } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { VendorForm } from "@/components/admin/finance/purchases/purchase-forms";

export const metadata = { title: "Edit Vendor" };

export default async function EditVendorPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "edit");
  if (!allowed) return (<><PageHeader title="Edit Vendor" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  const [meta, vendor] = await Promise.all([getPurchaseMeta(user), getVendor(id, user)]);
  const failed = [meta, vendor].find((r) => !r.ok);
  return (
    <>
      <PageHeader title={vendor.ok ? `Edit ${vendor.data.displayName}` : "Edit Vendor"} />
      {failed ? <Notice tone="warning">{failed.message}</Notice> : <VendorForm vendor={vendor.data} meta={meta.data} />}
    </>
  );
}
