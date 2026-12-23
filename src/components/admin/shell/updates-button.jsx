"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Megaphone } from "lucide-react";
import { releaseNotesUnseenAction } from "@/lib/actions/admin/release-notes";

/**
 * Top bar: Marketplace, App & Seller Updates. The number = Big website / app / seller panel updates published since this person last
 * opened the page (small changes are listed there but never counted, so the badge stays meaningful).
 */
export function UpdatesButton() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let live = true;
    const load = () =>
      releaseNotesUnseenAction()
        .then((res) => live && setCount(res?.ok ? Number(res.big) || 0 : 0))
        .catch(() => {});
    load();
    const timer = setInterval(load, 10 * 60 * 1000);
    const seen = () => setCount(0);
    window.addEventListener("ba:updates-seen", seen);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("ba:updates-seen", seen);
    };
  }, []);
  return (
    <Link
      href="/admin/updates"
      className="relative flex size-9 items-center justify-center rounded-md text-ink-soft hover:bg-neutral-bg hover:text-ink"
      aria-label={count ? `Marketplace, App & Seller updates: ${count} new` : "Marketplace, App & Seller updates"}
      title={count ? `${count} new website / app / seller update(s)` : "Marketplace, App & Seller updates"}
    >
      <Megaphone className="size-[18px]" aria-hidden />
      {count ? (
        <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger-ink px-1 text-[10px] leading-none font-semibold text-white">{count > 9 ? "9+" : count}</span>
      ) : null}
    </Link>
  );
}
