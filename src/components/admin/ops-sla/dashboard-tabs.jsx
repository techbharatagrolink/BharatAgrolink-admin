"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BellRing, Gauge, LayoutDashboard, LineChart, ListTodo, MapPin, MousePointerClick, Route, ShieldAlert, ShoppingCart, UserRound, Users, Waypoints } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * Section tabs for the Operations Dashboard. Every panel is rendered on the server and kept in the page
 * (inactive ones are hidden), so switching is instant and nothing is lost. The open tab is kept in ?tab=
 * (shareable, survives reload). In-page links such as #alerts / #process / #rto open the tab holding that
 * anchor and scroll to it, so the existing tiles and "?alert=...#alerts" links keep working.
 */

const TONE = {
  danger: "bg-danger-bg text-danger-ink",
  warning: "bg-warning-bg text-warning-ink",
  info: "bg-info-bg text-info-ink",
  neutral: "bg-neutral-bg text-ink-soft",
};

// Icons by name: a server component cannot pass the icon components (functions) to this client one.
/** Each tab's colour: icon, active underline and active background. */
const COLOR = {
  overview: { icon: "text-brand-600", on: "border-brand-600 bg-brand-50 text-brand-700" },
  todo: { icon: "text-sky-600", on: "border-sky-600 bg-sky-50 text-sky-800" },
  alerts: { icon: "text-rose-600", on: "border-rose-600 bg-rose-50 text-rose-800" },
  performance: { icon: "text-violet-600", on: "border-violet-600 bg-violet-50 text-violet-800" },
  bottlenecks: { icon: "text-amber-600", on: "border-amber-600 bg-amber-50 text-amber-800" },
  rto: { icon: "text-orange-600", on: "border-orange-600 bg-orange-50 text-orange-800" },
  team: { icon: "text-teal-600", on: "border-teal-600 bg-teal-50 text-teal-800" },
  trend: { icon: "text-indigo-600", on: "border-indigo-600 bg-indigo-50 text-indigo-800" },
  journey: { icon: "text-brand-600", on: "border-brand-600 bg-brand-50 text-brand-700" },
  visits: { icon: "text-sky-600", on: "border-sky-600 bg-sky-50 text-sky-800" },
  orders: { icon: "text-amber-600", on: "border-amber-600 bg-amber-50 text-amber-800" },
  profile: { icon: "text-violet-600", on: "border-violet-600 bg-violet-50 text-violet-800" },
  location: { icon: "text-rose-600", on: "border-rose-600 bg-rose-50 text-rose-800" },
};

const ICONS = { overview: LayoutDashboard, todo: ListTodo, alerts: BellRing, performance: Gauge, bottlenecks: Waypoints, rto: ShieldAlert, team: Users, trend: LineChart, journey: Route, visits: MousePointerClick, orders: ShoppingCart, profile: UserRound, location: MapPin };

export function DashboardTabs({ tabs }) {
  const ids = tabs.map((t) => t.id);
  const [active, setActive] = useState(ids[0]);
  const root = useRef(null);
  // Soft navigations (e.g. a tile to ?alert=breached#alerts) change the query without a hashchange event.
  const search = useSearchParams()?.toString() ?? "";

  const select = useCallback(
    (id, { scrollTo, push = true } = {}) => {
      if (!ids.includes(id)) return;
      setActive(id);
      if (push) {
        const url = new URL(window.location.href);
        if (id === ids[0]) url.searchParams.delete("tab");
        else url.searchParams.set("tab", id);
        url.hash = scrollTo ?? "";
        window.history.replaceState(window.history.state, "", url);
      }
      requestAnimationFrame(() => {
        const el = scrollTo ? document.getElementById(scrollTo) : root.current;
        if (!el) return;
        const top = el.getBoundingClientRect().top + window.scrollY - 120;
        if (scrollTo || window.scrollY > top) window.scrollTo({ top, behavior: "smooth" });
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids.join("|")],
  );

  /** The tab holding element #anchor (or null). */
  const tabOf = (anchor) => document.getElementById(anchor)?.closest("[data-tab-panel]")?.getAttribute("data-tab-panel") ?? null;

  useEffect(() => {
    const fromUrl = () => {
      const hash = decodeURIComponent(window.location.hash.slice(1));
      const byHash = hash ? tabOf(hash) : null;
      if (byHash) return select(byHash, { scrollTo: hash, push: false });
      const tab = new URL(window.location.href).searchParams.get("tab");
      if (tab && ids.includes(tab)) setActive(tab);
    };
    fromUrl();
    window.addEventListener("hashchange", fromUrl);
    return () => window.removeEventListener("hashchange", fromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // Phones: keep the open tab visible in the scrolling tab bar.
  useEffect(() => {
    document.getElementById(`ops-tab-${active}`)?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [active]);

  // Same-page "#anchor" links inside the dashboard: open the right tab, then scroll.
  const onClick = (e) => {
    const a = e.target.closest?.("a[href]");
    if (!a || e.metaKey || e.ctrlKey || a.target === "_blank") return;
    // "#anchor", or this same page (same query) + "#anchor": open the tab holding it instead of navigating.
    const url = new URL(a.getAttribute("href"), window.location.href);
    const here = url.origin === window.location.origin && url.pathname === window.location.pathname && url.search === window.location.search;
    if (!url.hash || !here) return;
    const anchor = decodeURIComponent(url.hash.slice(1));
    const tab = anchor && tabOf(anchor);
    if (!tab) return;
    e.preventDefault();
    select(tab, { scrollTo: anchor });
  };

  // Arrow keys move between tabs (WAI-ARIA tabs pattern).
  const onKey = (e) => {
    const i = ids.indexOf(active);
    const next = e.key === "ArrowRight" ? ids[(i + 1) % ids.length] : e.key === "ArrowLeft" ? ids[(i - 1 + ids.length) % ids.length] : null;
    if (!next) return;
    e.preventDefault();
    select(next);
    document.getElementById(`ops-tab-${next}`)?.focus();
  };

  return (
    <div ref={root} onClick={onClick} className="ops-clean">
      <div className="sticky top-14 z-20 -mx-3 mb-5 border-b border-line bg-canvas/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-canvas/85 sm:-mx-5 sm:px-5 lg:-mx-6 lg:px-6">
        <div role="tablist" aria-label="Dashboard sections" onKeyDown={onKey} className="-mb-px flex gap-1 overflow-x-auto py-1.5 scrollbar-thin sm:gap-1.5">
          {tabs.map((t) => {
            const on = t.id === active;
            const Icon = ICONS[t.icon];
            return (
              <button
                key={t.id}
                id={`ops-tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`ops-panel-${t.id}`}
                tabIndex={on ? 0 : -1}
                onClick={() => select(t.id)}
                className={cn(
                  "inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border-b-[3px] px-3 text-[15px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3.5",
                  on ? (COLOR[t.icon]?.on ?? COLOR.overview.on) : "border-transparent text-ink-soft hover:bg-surface hover:text-ink",
                )}
              >
                {Icon ? <Icon className={cn("size-[18px] shrink-0", COLOR[t.icon]?.icon)} strokeWidth={2.25} aria-hidden /> : null}
                {t.label}
                {t.count ? <span className={cn("min-w-5 rounded-full px-1.5 py-px text-center text-xs font-bold tabular", TONE[t.tone ?? "neutral"])}>{t.count}</span> : null}
              </button>
            );
          })}
        </div>
      </div>
      {tabs.map((t) => {
        return (
        <div
          key={t.id}
          id={`ops-panel-${t.id}`}
          role="tabpanel"
          aria-labelledby={`ops-tab-${t.id}`}
          data-tab-panel={t.id}
          hidden={t.id !== active}
          className="space-y-6 motion-safe:animate-[chart-fade_.2s_ease-out]"
        >
          {t.content}
        </div>
        );
      })}
    </div>
  );
}
