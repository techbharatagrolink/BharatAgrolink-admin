import { checkPermission } from "@/lib/auth/session";
import { getAccounts, getExemptionReasons, getItem, getItemUnits } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { ItemForm } from "@/components/admin/finance/books/item-form";

export const metadata = { title: "Edit Item" };

export default async function EditItemPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "edit");
  if (!allowed) return (<><PageHeader title="Edit Item" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  const [item, accounts, units, reasons] = await Promise.all([getItem(id, user), getAccounts({}, user), getItemUnits(user), getExemptionReasons(user)]);
  const failed = [item, accounts, units].find((r) => !r.ok);
  return (
    <>
      <PageHeader title={item.ok ? `Edit ${item.data.name}` : "Edit Item"} />
      {failed ? <Notice tone="warning">{failed.message}</Notice> : (
        <ItemForm
          item={item.data}
          accounts={(accounts.data ?? []).filter((a) => !a.isGroup && a.isActive)}
          units={units.data ?? []}
          reasons={reasons.ok ? reasons.data ?? [] : []}
          canSave
        />
      )}
    </>
  );
}
