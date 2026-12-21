import { checkPermission } from "@/lib/auth/session";
import { getAccounts, getExemptionReasons, getItem, getItemUnits } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { ItemForm } from "@/components/admin/finance/books/item-form";

export const metadata = { title: "New Item" };

/** New item; ?clone=<id> starts from a copy of that item (Zoho's "Clone Item"). */
export default async function NewItemPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "add");
  if (!allowed) return (<><PageHeader title="New Item" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const cloneId = Number.parseInt(sp.clone, 10) || 0;
  const [accounts, units, reasons, source] = await Promise.all([
    getAccounts({}, user), getItemUnits(user), getExemptionReasons(user), cloneId ? getItem(cloneId, user) : Promise.resolve(null),
  ]);
  const failed = [accounts, units].find((r) => !r.ok);
  return (
    <>
      <PageHeader title={source?.ok ? `Clone ${source.data.name}` : "New Item"} />
      {failed ? <Notice tone="warning">{failed.message}</Notice> : (
        <ItemForm
          item={source?.ok ? source.data : null}
          clone={Boolean(source?.ok)}
          accounts={(accounts.data ?? []).filter((a) => !a.isGroup && a.isActive)}
          units={units.data ?? []}
          reasons={reasons.ok ? reasons.data ?? [] : []}
          canSave
        />
      )}
    </>
  );
}
