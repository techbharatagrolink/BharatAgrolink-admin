"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { setItemActiveAction } from "@/lib/actions/admin/finance-books";

/** Mark as inactive / active (an inactive item is hidden from new invoices and bills, its history stays). */
export function ItemActiveButton({ id, isActive }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const toggle = () => start(async () => {
    const result = await setItemActiveAction(id, !isActive);
    if (!result.ok) return notify({ tone: "error", message: result.message });
    notify(isActive ? "Item marked inactive." : "Item marked active.");
    router.refresh();
  });
  return <Button variant="secondary" onClick={toggle} loading={pending}>{isActive ? "Mark as inactive" : "Mark as active"}</Button>;
}
