"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Collapsible wrapper for the Manage Orders summary cards (open by default). */
export function OrdersSummaryPanel({ refresh, children }) {
  const [open, setOpen] = useState(true);

  const toggle = () => setOpen((v) => !v);

  return (
    <div className="mb-4 rounded-xl border border-line bg-surface-muted/40 p-2.5 sm:p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={toggle} aria-expanded={open} className="inline-flex items-center gap-1.5 text-small font-semibold text-ink hover:text-brand-700">
          <ChevronDown className={cn("size-4 transition-transform", !open && "-rotate-90")} aria-hidden />
          Live summary
        </button>
        {refresh}
      </div>
      {open && <div className="mt-2 space-y-2">{children}</div>}
    </div>
  );
}
