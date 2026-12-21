import { checkPermission } from "@/lib/auth/session";
import { getPurchaseMeta } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { VendorForm } from "@/components/admin/finance/purchases/purchase-forms";

export const metadata = { title: "New Vendor" };

export default async function NewVendorPage() {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "add");
  if (!allowed) return (<><PageHeader title="New Vendor" /><PermissionDenied module="Accounts" /></>);
  const meta = await getPurchaseMeta(user);
  return (
    <>
      <PageHeader title="New Vendor" />
      {!meta.ok ? <Notice tone="warning">{meta.message}</Notice> : <VendorForm vendor={null} meta={meta.data} />}
    </>
  );
}
