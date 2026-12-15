import { checkPermission } from "@/lib/auth/session";
import { getAccounts } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { ItemForm } from "@/components/admin/finance/books/item-form";

export const metadata = { title: "New Item" };

export default async function NewItemPage() {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "add");
  if (!allowed) return (<><PageHeader title="New Item" /><PermissionDenied module="Accounts" /></>);
  const accounts = await getAccounts({}, user);
  return (
    <>
      <PageHeader title="New Item" />
      {!accounts.ok ? <Notice tone="warning">{accounts.message}</Notice> : (
        <ItemForm accounts={(accounts.data ?? []).filter((a) => !a.isGroup && a.isActive)} canSave />
      )}
    </>
  );
}
