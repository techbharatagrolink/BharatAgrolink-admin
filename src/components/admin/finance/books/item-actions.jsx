"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { deleteItemAction, setItemActiveAction } from "@/lib/actions/admin/finance-books";

/** Zoho's item header actions: edit (pencil) and More → Clone Item, Mark as Inactive / Active, Delete. */
export function ItemActions({ item, canAdd, canEdit, canDelete }) {
  const router = useRouter();
  const { notify } = useToast();
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const base = "/admin/accounts/items";

  const toggle = () => start(async () => {
    setMenu(false);
    const r = await setItemActiveAction(item.id, !item.isActive);
    if (!r.ok) return notify({ tone: "error", message: r.message });
    notify(item.isActive ? "Item marked inactive." : "Item marked active.");
    router.refresh();
  });
  const remove = () => start(async () => {
    const r = await deleteItemAction(item.id);
    if (!r.ok) {
      setConfirm(false);
      return notify({ tone: "error", message: r.message });
    }
    notify("Item deleted.");
    router.push(base);
    router.refresh();
  });

  return (
    <div className="relative flex items-center gap-2">
      {canEdit && <ButtonLink href={`${base}/${item.id}/edit`} variant="secondary" size="icon" aria-label="Edit item"><Pencil className="size-4" /></ButtonLink>}
      {(canAdd || canEdit || canDelete) && (
        <Button variant="secondary" onClick={() => setMenu((m) => !m)} loading={pending} aria-expanded={menu}>More ▾</Button>
      )}
      {menu && (
        <div className="absolute right-0 top-11 z-30 w-48 rounded-md border border-line bg-canvas py-1 shadow-lg" onMouseLeave={() => setMenu(false)}>
          {canAdd && <a href={`${base}/new?clone=${item.id}`} className="block px-3 py-2 text-sm hover:bg-surface">Clone Item</a>}
          {canEdit && <button type="button" onClick={toggle} className="block w-full px-3 py-2 text-left text-sm hover:bg-surface">{item.isActive ? "Mark as Inactive" : "Mark as Active"}</button>}
          {canDelete && item.createdSource !== "system" && (
            <button type="button" onClick={() => { setMenu(false); setConfirm(true); }} className="block w-full px-3 py-2 text-left text-sm text-danger-ink hover:bg-surface">Delete</button>
          )}
        </div>
      )}
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={remove}
        loading={pending}
        title="Delete item?"
        description={`"${item.name}" will be removed from Items. This cannot be undone; mark it inactive instead if you may need it again.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
