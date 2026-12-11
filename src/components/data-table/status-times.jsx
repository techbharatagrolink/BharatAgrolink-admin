"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The "i" next to an order's status (Manage Orders, My Orders): on hover / tap it lists when each step of
 * the order's products happened. Times come from order_product (create_date, pickup_date, in_transit_date,
 * out_for_delivery_date, delivery_date, rto_date, rejected_at, status_date) as stored, IST wall clock, so
 * they are shown as written, never shifted by the browser's timezone.
 */

const STEPS = [
  { key: "placed", label: "Placed" },
  { key: "pickedUp", label: "Picked up" },
  { key: "inTransit", label: "In transit" },
  { key: "outForDelivery", label: "Out for delivery" },
  { key: "delivered", label: "Delivered" },
  { key: "rto", label: "RTO", onlyIfSet: true },
  { key: "rejected", label: "Rejected", onlyIfSet: true },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const STAMP = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/;

/** "2026-12-03 17:06:32" -> "03 Dec, 5:06 PM"; a midnight time (pickup is often date-only) -> "03 Dec". */
export function stampLabel(value) {
  const m = STAMP.exec(String(value ?? ""));
  if (!m) return null;
  const [, , mo, d, hh, mm] = m;
  const day = `${d} ${MONTHS[Number(mo) - 1]}`;
  if (hh == null || (hh === "00" && mm === "00")) return day;
  const h = Number(hh);
  return `${day}, ${h % 12 || 12}:${mm} ${h < 12 ? "AM" : "PM"}`;
}

/** Whole days between a stored stamp and now (both read as IST wall clock). */
export function daysSince(value, now = new Date()) {
  const m = STAMP.exec(String(value ?? ""));
  if (!m) return null;
  const [, y, mo, d] = m;
  const istNow = new Date(now.getTime() + 330 * 60000);
  const today = Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate());
  const days = Math.round((today - Date.UTC(Number(y), Number(mo) - 1, Number(d))) / 86400000);
  return days < 0 ? null : days;
}

function sinceLabel(value) {
  const days = daysSince(value);
  if (days == null) return null;
  return days === 0 ? "since today" : days === 1 ? "since 1 day" : `since ${days} days`;
}

function hasTimes(line) {
  return Boolean(line?.times && Object.values(line.times).some(Boolean));
}

function LineSteps({ line }) {
  const t = line.times ?? {};
  const since = sinceLabel(t.statusSince);
  const shown = STEPS.filter((s) => !s.onlyIfSet || t[s.key]);
  // A step with no time before a later step that has one did happen; the courier just never sent its time.
  const lastSet = shown.reduce((last, s, i) => (t[s.key] ? i : last), -1);
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <span className="font-semibold text-ink">{line.status || "Placed"}</span>
        {since ? <span className="text-micro text-ink-muted">{since}</span> : null}
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5">
        {shown.map((s, i) => (
          <div key={s.key} className="contents">
            <dt className="text-ink-muted">{s.label}</dt>
            <dd className={cn("text-right tabular-nums", t[s.key] ? "text-ink" : "text-ink-soft")}>
              {stampLabel(t[s.key]) ?? (i < lastSet ? <span className="italic" title="This step happened, but the courier did not send its time.">not recorded</span> : "—")}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function StatusTimes({ lines }) {
  const list = (Array.isArray(lines) ? lines : []).filter(hasTimes);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const panelRef = useRef(null);
  const closeTimer = useRef(null);

  const show = () => {
    clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const hide = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 120);
  };

  // Drawn on <body> at a fixed spot next to the "i", so a table cell cannot clip it.
  useLayoutEffect(() => {
    if (!open) return undefined;
    const place = () => {
      const r = btnRef.current?.getBoundingClientRect();
      if (!r) return;
      const width = Math.min(280, window.innerWidth - 16);
      const h = panelRef.current?.offsetHeight ?? 200;
      const left = Math.max(8, Math.min(r.left - 8, window.innerWidth - width - 8));
      const below = r.bottom + 6 + h <= window.innerHeight - 8 || r.top - 6 - h < 8;
      setPos(below ? { left, width, top: r.bottom + 6 } : { left, width, bottom: window.innerHeight - r.top + 6 });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  // Tap outside / Escape closes it (touch screens have no hover).
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (btnRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown, { passive: true });
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  if (!list.length) return null;
  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-label="Status times"
        aria-expanded={open}
        className="ml-1 inline-flex size-5 shrink-0 items-center justify-center rounded-full align-middle text-ink-muted hover:bg-surface-muted hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-600"
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <Info className="size-3.5" aria-hidden />
      </button>
      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="tooltip"
            onMouseEnter={show}
            onMouseLeave={hide}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-[96] max-h-[70vh] overflow-y-auto rounded-lg border border-line bg-surface p-3 text-small shadow-[var(--shadow-pop)]"
            style={pos ? { left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom } : { left: -9999, top: 0, width: 280 }}
          >
            <div className="space-y-3 divide-y divide-line">
              {list.map((line) => (
                <div key={line.id} className="pt-3 first:pt-0">
                  {list.length > 1 ? <p className="mb-1 truncate text-micro text-ink-muted" title={line.productName}>{line.productName || `Item ${line.id}`}</p> : null}
                  <LineSteps line={line} />
                </div>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
