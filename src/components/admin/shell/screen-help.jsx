"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BookOpen, Info } from "lucide-react";
import { navigation } from "@/lib/content/admin/navigation";
import { Popover } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/**
 * "About this screen" button next to the breadcrumbs. When the User Manual describes the screen you are on, it
 * shows that description, the step-by-step guide for it (when there is one) and a link to the exact place in the
 * manual. A detail page (one order, one seller…) shows the entry of the list it belongs to.
 * The manual text is loaded only when the button is opened, so it adds nothing to page loads.
 */

const pathOf = (href) => String(href ?? "").split(/[?#]/)[0];

const LEAVES = navigation.flatMap((section) =>
  section.items.flatMap((item) =>
    (item.children ?? [item])
      .filter((leaf) => leaf.href)
      .map((leaf) => ({
        key: leaf.key,
        label: leaf.label,
        path: pathOf(leaf.href),
        plain: !/[?#]/.test(leaf.href),
        trail: [section.section, item.children ? item.label : null].filter(Boolean).join(" › "),
      })),
  ),
);

/** The manual entry for a path: the screen itself, else the closest parent screen (detail pages). */
function findScreen(pathname) {
  // Several menu items can open the same path (dashboard sections, order tabs): prefer the one without ?/#.
  const pick = (path) => {
    const same = LEAVES.filter((l) => l.path === path);
    return same.find((l) => l.plain) ?? same[0];
  };
  const own = pick(pathname);
  if (own) return { leaf: own, exact: true };
  // Detail pages (/admin/orders/BAO-…): the closest list screen above them.
  const parent = LEAVES.filter((l) => l.path.length > 7 && pathname.startsWith(`${l.path}/`)).sort((a, b) => b.path.length - a.path.length)[0];
  return parent ? { leaf: pick(parent.path), exact: false } : null;
}

/** "**bold**" in the manual text → <b>. */
function Rich({ text }) {
  return String(text)
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) => (part.startsWith("**") ? <b key={i} className="font-semibold text-ink">{part.slice(2, -2)}</b> : part));
}

export function ScreenHelp({ className }) {
  const pathname = usePathname();
  const [manual, setManual] = useState(null);
  const match = pathname?.startsWith("/admin/help") ? null : findScreen(pathname || "");
  if (!match) return null;
  const { leaf, exact } = match;

  const load = () => {
    if (!manual) import("@/lib/content/admin/user-manual").then((m) => setManual({ guide: m.screenGuide, workflows: m.workflows }));
  };
  const guide = manual?.guide?.[leaf.key];
  const workflow = exact ? manual?.workflows?.find((w) => pathOf(w.href) === leaf.path) : null;
  const anchor = workflow ? workflow.id : `screen-${leaf.key}`;

  return (
    <Popover
      align="left"
      label="About this screen"
      sheetOnPhone
      className={cn("shrink-0", className)}
      panelClassName="w-[24rem] max-w-[calc(100vw-1.5rem)]"
      trigger={({ toggle, props }) => (
        <button
          type="button"
          {...props}
          onClick={(event) => {
            load();
            toggle(event);
          }}
          onMouseEnter={load}
          onFocus={load}
          title="About this screen"
          aria-label="About this screen"
          className="flex size-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-neutral-bg hover:text-brand-700"
        >
          <Info className="size-4" aria-hidden />
        </button>
      )}
    >
      <div className="p-4 text-left">
        <p className="text-micro font-semibold tracking-wide text-ink-muted uppercase">{exact ? "About this screen" : "This page is part of"}</p>
        <p className="mt-0.5 font-semibold text-ink">{leaf.label}</p>
        {leaf.trail && <p className="text-xs text-ink-muted">{leaf.trail}</p>}
        <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">{manual ? guide || "No description yet." : "Loading…"}</p>
        {workflow && (
          <div className="mt-3 rounded-lg border border-line bg-surface-muted p-3">
            <p className="mb-1.5 text-xs font-semibold text-ink">How to: {workflow.title}</p>
            <ol className="list-decimal space-y-1 pl-4 text-small text-ink-soft marker:font-semibold marker:text-[#8A6D1D]">
              {workflow.steps.map((s) => (
                <li key={s}>
                  <Rich text={s} />
                </li>
              ))}
            </ol>
          </div>
        )}
        <Link
          href={`/admin/help/manual#${anchor}`}
          data-close
          className="mt-3.5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B7A4B] underline decoration-[#0B7A4B]/40 underline-offset-[3px] hover:text-[#075C38] hover:decoration-current dark:text-[#5FD39B] dark:decoration-[#5FD39B]/50"
        >
          <BookOpen className="size-4" aria-hidden /> Read more in the User Manual
        </Link>
      </div>
    </Popover>
  );
}
