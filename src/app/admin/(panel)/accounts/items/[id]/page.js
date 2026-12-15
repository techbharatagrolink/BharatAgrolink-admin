import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getAccounts, getItem } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Badge } from "@/components/ui/badge";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { ItemForm } from "@/components/admin/finance/books/item-form";
import { ItemActiveButton } from "@/components/admin/finance/books/item-active-button";

export const metadata = { title: "Item" };

export default async function ItemPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Item" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  const [item, accounts] = await Promise.all([getItem(id, user), getAccounts({}, user)]);
  if (!item.ok) return (<><PageHeader title="Item" /><Notice tone="warning">{item.message}</Notice></>);
  const canEdit = can(user, BOOKS_PERMISSION, "edit");
  return (
    <>
      <PageHeader
        title={item.data.name}
        meta={!item.data.isActive ? <Badge tone="neutral">Inactive</Badge> : null}
        description={`Added by ${item.data.createdBy ?? "—"}`}
        actions={canEdit ? <ItemActiveButton id={item.data.id} isActive={item.data.isActive} /> : null}
      />
      {!accounts.ok ? <Notice tone="warning">{accounts.message}</Notice> : (
        <ItemForm item={item.data} accounts={(accounts.data ?? []).filter((a) => !a.isGroup && a.isActive)} canSave={canEdit} />
      )}
    </>
  );
}
