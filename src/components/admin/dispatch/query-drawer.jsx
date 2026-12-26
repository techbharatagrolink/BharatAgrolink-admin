"use client";

import { useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Drawer } from "@/components/ui/dialog";

const noopSubscribe = () => () => {};

/** A drawer opened by a query parameter (?leave=12), so alerts can link straight to one record. Closing removes `params`. */
export function QueryDrawer({ params, title, description, children, width = "max-w-2xl" }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  // false on the server and during hydration: the drawer is a portal, which the server cannot render.
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const close = () => {
    const next = new URLSearchParams(search);
    for (const p of params) next.delete(p);
    router.push(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  if (!ready) return null;
  return (
    <Drawer open onClose={close} title={title} description={description} width={width}>
      {children}
    </Drawer>
  );
}
