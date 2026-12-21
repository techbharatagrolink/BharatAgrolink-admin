"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, useTransition } from "react";
import { startRouteProgress } from "@/components/admin/shell/route-progress";
import { writeGlobalDate } from "@/lib/global-date";

/**
 * Inside <ShallowQuery value>, setParams only rewrites the browser URL (history.replaceState, which
 * Next syncs into useSearchParams) and the page itself fetches its data, so no server render or
 * route progress bar runs on every filter click.
 */
export const ShallowQuery = createContext(false);

/*
 * Pending change: the query a filter / search / page click asked for, shared by every control of the page until
 * the URL (and the server render) catches up. Controls show the new value at once instead of the old one until
 * the results arrive, and a second click builds on the first instead of undoing it.
 */
let pendingQuery = null; // { path, qs, base } — base: the URL's query when the change was made
const listeners = new Set();
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const setPending = (next) => {
  pendingQuery = next;
  for (const fn of listeners) fn();
};
const pendingSnapshot = () => pendingQuery;
const noPending = () => null;

/** Reads and writes list state (filters, search, sort, page) in the URL. */
export function useQueryState() {
  const shallow = useContext(ShallowQuery);
  const router = useRouter();
  const pathname = usePathname();
  const urlParams = useSearchParams();
  const [transitionPending, startTransition] = useTransition();
  const pending = useSyncExternalStore(subscribe, pendingSnapshot, noPending);
  const urlQs = urlParams.toString();
  const ahead = pending && pending.path === pathname && pending.base === urlQs ? pending : null;
  // what the controls show: the asked-for query while it loads, else the URL
  const aheadQs = ahead?.qs;
  const searchParams = useMemo(() => (aheadQs != null ? new URLSearchParams(aheadQs) : urlParams), [aheadQs, urlParams]);

  // the URL moved on (the change arrived, or another link / back button): the pending change is done
  useEffect(() => {
    if (pendingQuery && (pendingQuery.path !== pathname || pendingQuery.base !== urlQs)) setPending(null);
  }, [pathname, urlQs]);

  const setParams = useCallback(
    (updates, { resetPage = true } = {}) => {
      const current = pendingQuery && pendingQuery.path === pathname && pendingQuery.base === urlQs ? pendingQuery.qs : urlQs;
      const params = new URLSearchParams(current);
      for (const [key, value] of Object.entries(updates)) {
        if (value == null || value === "") params.delete(key);
        else params.set(key, String(value));
      }
      if (resetPage && !("page" in updates)) params.delete("page");
      const qs = params.toString();
      if (qs === current) return;
      // clearing the page's dates clears the remembered global date too, so it is not put straight back
      const cur = new URLSearchParams(current);
      if ((cur.has("from") || cur.has("to")) && !params.has("from") && !params.has("to")) writeGlobalDate(null);
      if (shallow) {
        // null state: Next skips syncing useSearchParams when the state already holds its own router data
        window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
        return;
      }
      setPending(qs === urlQs ? null : { path: pathname, qs, base: urlQs });
      startRouteProgress();
      startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
    },
    [pathname, router, urlQs, shallow],
  );

  const get = useCallback((key) => searchParams.get(key) || "", [searchParams]);

  return { get, setParams, pending: transitionPending || Boolean(ahead), searchParams };
}

/*
 * Filters are for the moment: a page refresh (F5 / reload button) opens the list without the search, filters,
 * column filters, status tab and page number that were applied before. The date stays (it is the panel-wide
 * global date) and so do the sort and rows per page. Only the page that was reloaded is reset, once: links that
 * open a list with a filter (a notification, "Open list") keep it.
 */
const resetDone = new Set();
const RESET_WINDOW_MS = 15_000;

function reloadedHere(pathname) {
  if (typeof performance === "undefined" || performance.now() > RESET_WINDOW_MS) return false;
  const nav = performance.getEntriesByType?.("navigation")?.[0];
  if (nav?.type !== "reload") return false;
  try {
    return new URL(nav.name).pathname === pathname;
  } catch {
    return false;
  }
}

export function useResetOnReload(id, keys) {
  const { searchParams, setParams } = useQueryState();
  const pathname = usePathname();
  useEffect(() => {
    const mark = `${pathname}|${id}`;
    if (resetDone.has(mark)) return;
    resetDone.add(mark);
    if (!reloadedHere(pathname)) return;
    const applied = [...new Set(keys)].filter((k) => k && searchParams.has(k));
    if (applied.length) setParams(Object.fromEntries(applied.map((k) => [k, ""])));
    // once per page load: later filter changes must not be undone
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
