"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const DATE_KEYS = ["rzp_from", "rzp_to", "rzp_page"];

/**
 * Razorpay payment history: a browser reload drops the picked dates (and the page number), so the list goes
 * back to the API's default range. Search, status and method stay.
 */
export function RazorpayReloadReset() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const nav = performance.getEntriesByType?.("navigation")?.[0];
    if (nav?.type !== "reload" || !DATE_KEYS.some((k) => searchParams.has(k))) return;
    const params = new URLSearchParams(searchParams.toString());
    for (const k of DATE_KEYS) params.delete(k);
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}${window.location.hash}`, { scroll: false });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, on the page load itself

  return null;
}
