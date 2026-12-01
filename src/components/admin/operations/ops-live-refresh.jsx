"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

const REFRESH_MS = 60_000;
const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Kolkata" });

/**
 * Refresh control for live summary counts: reloads on demand and, with `auto`, every 60 s while the tab is
 * visible and again as soon as a hidden tab is shown. `generatedAt` is the API's timestamp.
 */
export function OpsLiveRefresh({ generatedAt, auto = true }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const lastReload = useRef(0);

  useEffect(() => {
    if (!auto) return undefined;
    const reload = () => {
      lastReload.current = Date.now();
      startTransition(() => router.refresh());
    };
    lastReload.current = Date.now();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") reload();
    }, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - lastReload.current >= REFRESH_MS) reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, auto]);

  // Fixed IST formatter on the API timestamp: server and client render the same text.
  const updated = generatedAt ? timeFormat.format(new Date(generatedAt)) : "";

  return (
    <div className="flex items-center gap-2 text-xs text-ink-muted">
      <span className="inline-flex items-center gap-1.5">
        <span className="size-1.5 rounded-full bg-success-ink" aria-hidden />
        {auto ? "Live · updates every minute" : "Updated"}{updated ? `${auto ? " · last" : ""} ${updated}` : ""}
      </span>
      <button
        type="button"
        onClick={() => {
          lastReload.current = Date.now();
          startTransition(() => router.refresh());
        }}
        disabled={pending}
        className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 font-medium text-ink-soft hover:border-line-strong disabled:opacity-60"
      >
        <RefreshCw className={cn("size-3.5", pending && "animate-spin")} aria-hidden />
        Refresh
      </button>
    </div>
  );
}
