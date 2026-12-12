"use client";

import { Suspense, useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { GLOBAL_DATE_EVENT, parseGlobalDate, readGlobalDate, serializeGlobalDate, writeGlobalDate } from "@/lib/global-date";

/*
 * The global date in the top bar. Picking a range remembers it (cookie) and applies it to the page on screen
 * (?from=&to=); every page opened afterwards gets the same range (proxy.js). A date picked on a page's own
 * filter becomes the global date too, and clearing it there clears the global date.
 */

const subscribe = (callback) => {
  window.addEventListener(GLOBAL_DATE_EVENT, callback);
  return () => window.removeEventListener(GLOBAL_DATE_EVENT, callback);
};
const snapshot = () => serializeGlobalDate(readGlobalDate());
const serverSnapshot = () => "";
const OWN_DATE_PARAMS = ["range", "preset", "fy", "season", "cycle"];
const PAGING = ["page", "rc_page", "rzp_page"];

function GlobalDateInner({ className }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const stored = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const urlRange = parseGlobalDate(`${searchParams.get("from") ?? ""}_${searchParams.get("to") ?? ""}`);
  const shown = urlRange ?? parseGlobalDate(stored);
  const last = useRef({ pathname: null, hadDates: false });

  // Keep the global date in step with the page: a range picked on a page's own filter becomes global; clearing
  // it there (same page, dates removed, no other date choice) clears the global date.
  useEffect(() => {
    const had = last.current;
    last.current = { pathname, hadDates: Boolean(urlRange) };
    if (urlRange) {
      if (serializeGlobalDate(urlRange) !== serializeGlobalDate(readGlobalDate())) writeGlobalDate(urlRange);
      return;
    }
    const ownChoice = OWN_DATE_PARAMS.some((k) => searchParams.has(k));
    if (had.pathname === pathname && had.hadDates && !ownChoice) writeGlobalDate(null);
  }, [pathname, searchParams, urlRange?.from, urlRange?.to]); // eslint-disable-line react-hooks/exhaustive-deps

  const apply = ({ from, to }) => {
    const range = from && to ? parseGlobalDate(`${from}_${to}`) : null;
    writeGlobalDate(range);
    const params = new URLSearchParams(searchParams.toString());
    for (const k of PAGING) params.delete(k);
    if (range) {
      // the page's own preset (Last 7 days, FY…) gives way to the picked range
      for (const k of OWN_DATE_PARAMS) params.delete(k);
      params.set("from", range.from);
      params.set("to", range.to);
    } else {
      params.delete("from");
      params.delete("to");
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  return (
    <DateRangePicker
      label="Date for all pages"
      placeholder="All dates"
      from={shown?.from ?? ""}
      to={shown?.to ?? ""}
      onChange={apply}
      size="sm"
      align="right"
      className={className}
    />
  );
}

/** Top bar: the panel-wide date range. */
export function GlobalDate({ className }) {
  return (
    <Suspense fallback={null}>
      <GlobalDateInner className={className} />
    </Suspense>
  );
}
