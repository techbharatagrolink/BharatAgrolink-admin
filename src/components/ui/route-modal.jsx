"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SquarePlus } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { LinkViewer } from "@/components/data-table/record/link-viewer";

/*
 * Shows a routed page (e.g. a create form) in a pop-up over the current list. Used by the intercepted routes in
 * app/admin/(panel)/@modal: clicking "Add / Create" inside the panel opens the form here; opening the same URL
 * directly (or refreshing) still shows it as a full page. Closing goes back to the list. Links inside the form
 * (e.g. "All sellers") open in a pop-up over it, never leaving the form.
 */
/** When the loading skeleton was last shown: the form that replaces it appears in place, without a second pop. */
let skeletonShownAt = 0;

export function RouteModal({ title, children }) {
  const router = useRouter();
  const [replacesSkeleton] = useState(() => Date.now() - skeletonShownAt < 30_000);
  // An admin page opened from a link in the form (e.g. "All sellers"), shown on top of the form (null = none).
  const [viewer, setViewer] = useState(null);
  // Links inside the form never leave it: another admin page opens in a pop-up over the form, and closing that
  // pop-up lands back on the form exactly as it was (typed values kept). Links to other sites open a new tab.
  const onClickCapture = (e) => {
    const a = e.target.closest?.("a[href]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.target === "_blank" || a.hasAttribute("download")) return;
    const to = new URL(a.getAttribute("href"), window.location.href);
    if (to.origin !== window.location.origin || !to.pathname.startsWith("/admin")) return;
    if (to.pathname === window.location.pathname) return;
    e.preventDefault();
    e.stopPropagation();
    setViewer({ href: `${to.pathname}${to.search}${to.hash}`, title: (a.textContent || "").trim() || "Page" });
  };
  return (
    <>
      <Dialog open size="2xl" title={<span className="inline-flex items-center gap-2"><SquarePlus className="size-5 text-brand-600" strokeWidth={2.25} aria-hidden />{title}</span>} noEnter={replacesSkeleton} onClose={() => (viewer ? setViewer(null) : router.back())}>
        <div className="[&_h1]:sr-only" onClickCapture={onClickCapture}>
          {children}
        </div>
      </Dialog>
      {viewer ? <LinkViewer href={viewer.href} title={viewer.title} onClose={() => setViewer(null)} /> : null}
    </>
  );
}

/** Shown at once while a create form loads (app/admin/(panel)/@modal/(.)…/loading.js): the pop-up opens on click. */
export function RouteModalLoading() {
  const router = useRouter();
  useEffect(() => {
    skeletonShownAt = Date.now();
  }, []);
  return (
    <Dialog open size="2xl" title="Loading…" onClose={() => router.back()}>
      <div className="animate-pulse space-y-4 py-2" aria-busy="true" aria-label="Loading the form">
        <div className="h-4 w-1/3 rounded bg-neutral-bg" />
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="space-y-2">
              <div className="h-3 w-24 rounded bg-neutral-bg" />
              <div className="h-9 rounded-lg bg-neutral-bg" />
            </div>
          ))}
        </div>
        <div className="h-24 rounded-lg bg-neutral-bg" />
      </div>
    </Dialog>
  );
}
