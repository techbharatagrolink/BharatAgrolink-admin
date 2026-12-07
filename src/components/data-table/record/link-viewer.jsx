"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ArrowUpRight, Loader2, X } from "lucide-react";

/*
 * Opens an admin page (e.g. a record's "Inventory → Open" link) in a pop-up over the current screen, so nothing
 * underneath changes: closing it lands exactly where the person was (same list, same scroll, same record open).
 * The page is shown in a frame without the panel's sidebar and top bar (admin-shell.jsx, embedded mode).
 * "Open in this tab" leaves for the page itself.
 */
export function LinkViewer({ href, title, onClose }) {
  const [loading, setLoading] = useState(true);

  // The browser's Back button closes this pop-up (back to the form / details under it), not the page: a history
  // entry is added on open; Back removes it. ✕, Esc and clicking outside go the same way.
  // Latest onClose, so the history entry below is added once per opening (callers pass a new function each render).
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    window.history.pushState(window.history.state, "", window.location.href);
    const onPop = () => onCloseRef.current();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const close = () => window.history.back();

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        window.history.back();
      }
    };
    // Capture phase: Esc closes this pop-up first, not the quick view under it.
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, []);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4" role="presentation">
      <button type="button" aria-label="Close" onClick={close} className="absolute inset-0 bg-ink/40 backdrop-blur-[1px]" />
      <section role="dialog" aria-modal="true" aria-label={title} className="relative flex h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-2xl sm:h-[88dvh] sm:max-w-[min(1280px,calc(100vw-2rem))] sm:rounded-2xl">
        <header className="flex items-center gap-2 border-b border-line px-4 py-2.5">
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{title}</h2>
          <Link href={href} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-ink-soft transition hover:border-line-strong hover:text-ink" title="Leave this screen and open the page">
            Open in this tab <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
          <button type="button" onClick={close} className="rounded-md p-1.5 text-ink-muted transition hover:bg-neutral-bg hover:text-ink" aria-label="Close" title="Close (Esc)">
            <X className="size-4" aria-hidden />
          </button>
        </header>
        <div className="relative min-h-0 flex-1 bg-canvas">
          {loading ? (
            <p className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-ink-muted">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Loading…
            </p>
          ) : null}
          <iframe src={href} title={title} onLoad={() => setLoading(false)} className="size-full border-0" />
        </div>
      </section>
    </div>,
    document.body,
  );
}
