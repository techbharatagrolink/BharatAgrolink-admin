"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronLeft, ChevronRight, Database, ExternalLink, History, LayoutGrid, List, Loader2, Maximize2, Minimize2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { PopoverInlineContext } from "@/components/ui/popover";
import { Cell, formatCellValue, resolveHref } from "../cells";
import { StructuredValue } from "./structured-value";
import { isLinkField, linkLabel } from "@/lib/format-structured";
import { LinkViewer } from "./link-viewer";
import { FieldLabel, actionIcon } from "@/lib/field-icons";
import { CopyField } from "./copy-field";
import { OrderJourney } from "./order-journey";

/*
 * Quick view of one table record (Universal Table, subtask 3). Opens on a row click with the row data already on
 * screen, so it is instant (no request). Desktop / tablet: a centred pop-up over the list; phone: a bottom
 * sheet. Image columns show as pictures, never as their links. Shows the record's title, status and key fields, the other fields under "More details", the row actions
 * the user's role allows (already filtered on the server) and "Open full page" when the record has a page.
 * Keyboard: Esc closes, ↑ / ↓ (or K / J) go to the previous / next record.
 */

const isEmpty = (v) => v == null || v === "" || (Array.isArray(v) && v.length === 0);

/** Buttons per line: all on one line up to 5; from 6 on, 3 per line (2 or 3 lines). */
const PER_LINE = (n) => (n <= 5 ? n : 3);
function rowsOf(items) {
  const per = PER_LINE(items.length);
  const out = [];
  for (let i = 0; i < items.length; i += per) out.push(items.slice(i, i + per));
  return out;
}

/** Record fields that are internal plumbing, not details for people. */
const HIDDEN_RECORD_KEY = /^(__|_)|(CloudflareId|Id)$|^(id|version|password|token|hash)$/i;
const humanize = (k) => String(k).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").replace(/^./, (c) => c.toUpperCase());
const stripHtml = (v) => String(v).replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

/** An action's label with its coloured icon (Edit, Delete, Approve, Verify, Sync …). */
function ActionLabel({ label }) {
  const hit = actionIcon(label);
  return (
    <span className="inline-flex min-w-0 items-center justify-center gap-1.5">
      {hit ? <hit.Icon className={cn("size-4 shrink-0", hit.tone)} strokeWidth={2.25} aria-hidden /> : null}
      <span className="min-w-0">{label}</span>
    </span>
  );
}

/** "Open ↗": an admin page in this tab, another site in a new one. */
function OpenLink({ href, onOpen }) {
  const url = String(href).trim();
  const external = /^https?:\/\//i.test(url);
  // Admin pages open in a pop-up over this one (closing it lands back here); other sites in a new tab.
  if (!external && onOpen)
    return (
      <button type="button" onClick={() => onOpen(url)} className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">
        Open <ChevronRight className="size-3.5" aria-hidden />
      </button>
    );
  return external ? (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">
      Open <ExternalLink className="size-3.5" aria-hidden />
    </a>
  ) : (
    <Link href={url} className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">
      Open <ChevronRight className="size-3.5" aria-hidden />
    </Link>
  );
}

/** One value of the full record, readable: pictures as images, HTML as text, lists joined, Yes / No. */
function RecordValue({ value }) {
  if (value == null || value === "") return <span className="text-ink-muted">—</span>;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  // Lists and objects (variants, services…) as readable cards / lines, never raw JSON.
  if (Array.isArray(value) || typeof value === "object") return <StructuredValue value={value} />;
  const text = String(value);
  if (isImageUrl(text))
    return (
      <a href={text} target="_blank" rel="noopener noreferrer" title="Open the full image">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={text} alt="" loading="lazy" className="h-24 w-auto max-w-full rounded-lg border border-line bg-surface-muted object-contain" />
      </a>
    );
  if (/<[a-z][\s\S]*>/i.test(text)) return <p className="max-h-40 overflow-y-auto text-sm whitespace-pre-line text-ink-soft">{stripHtml(text)}</p>;
  if (/^https?:\/\//i.test(text))
    return (
      <a href={text} target="_blank" rel="noopener noreferrer" className="break-all text-brand-700 hover:underline">
        {text}
      </a>
    );
  return text;
}

/** A value that is a link to a picture (Cloudflare Images, or a .jpg / .png / .webp … URL). */
const IMAGE_URL = /^https?:\/\/(?:[^\s/]+\.)?imagedelivery\.net\/\S+$|^https?:\/\/\S+\.(?:jpe?g|png|webp|gif|avif|svg)(?:\?\S*)?$/i;
const isImageUrl = (v) => typeof v === "string" && IMAGE_URL.test(v.trim());

function Field({ column, row, renderValue }) {
  if (renderValue) {
    return (
      <div className="min-w-0 py-2">
        <dt className="text-[12.5px] font-medium text-ink-soft"><FieldLabel label={typeof column.label === "string" ? column.label : column.key} fieldKey={column.key} type={column.type} /></dt>
        <dd className="mt-1 min-w-0 text-[14.5px] leading-snug break-words text-ink [&_.truncate]:whitespace-normal"><CopyField label={typeof column.label === "string" ? column.label : column.key}>{renderValue(column)}</CopyField></dd>
      </div>
    );
  }
  if (isImageUrl(row[column.key])) {
    return (
      <div className="min-w-0 py-2">
        <dt className="text-[12.5px] font-medium text-ink-soft"><FieldLabel label={typeof column.label === "string" ? column.label : column.key} fieldKey={column.key} type={column.type} /></dt>
        <dd className="mt-1">
          <a href={row[column.key]} target="_blank" rel="noopener noreferrer" title="Open the full image">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={row[column.key]} alt="" loading="lazy" className="h-20 w-auto max-w-full rounded-lg border border-line bg-surface-muted object-contain" />
          </a>
        </dd>
      </div>
    );
  }
  return (
    <div className="min-w-0 py-2">
      <dt className="text-[12.5px] font-medium text-ink-soft"><FieldLabel label={typeof column.label === "string" ? column.label : column.key} fieldKey={column.key} type={column.type} /></dt>
      <dd className="mt-1 min-w-0 text-[14.5px] leading-snug break-words text-ink [&_.truncate]:whitespace-normal">
        <CopyField label={typeof column.label === "string" ? column.label : column.key}>
          <Cell column={column} row={row} />
        </CopyField>
      </dd>
    </div>
  );
}

/**
 * row: the formatted row (viewOf); columns: every column; keyKeys: the columns shown in the table (key info);
 * actions: row actions for this row; onAction(action); href: the record's page; onPrev / onNext: other records.
 */
/**
 * renderValue (optional, hand-built tables): (column) => the cell exactly as the table draws it. With it, every
 * column counts as filled, and the table's own "Actions" column (its buttons) is shown in the footer.
 */
/**
 * Detail modal (subtask 4): "Full details" turns the quick view into a large pop-up with tabs, on the same page.
 * loadRecord (optional): () => Promise<{ ok, record, message }> — the complete record from the server ("Record" tab).
 * recordLabels: field name -> label for that record. expanded / onExpandedChange: controlled by the table (?view=id).
 */
export function QuickView({ row, columns, keyKeys, actions = [], onAction, href, position, onPrev, onNext, onClose, renderValue, loadRecord, recordLabels = {}, expanded: expandedProp = false, onExpandedChange, onLeave }) {
  // An admin page opened from a link in the details, shown over this view (null = none).
  const [viewer, setViewer] = useState(null);
  // Tables that keep the detail modal in the address (?view=) control it; on the others (hand-built tables, mini
  // tables) the quick view opens and closes it by itself.
  const [selfExpanded, setSelfExpanded] = useState(false);
  const expanded = onExpandedChange ? expandedProp : selfExpanded;
  const toggleExpanded = (open) => {
    if (onExpandedChange) onExpandedChange(open);
    else setSelfExpanded(open);
    // A short grow / fade so the size change is smooth (skipped when the person prefers reduced motion).
    requestAnimationFrame(() => {
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
      panel.current?.animate?.([{ opacity: 0.4, scale: 0.97 }, { opacity: 1, scale: 1 }], { duration: 220, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" });
    });
  };
  const [more, setMore] = useState(false);
  const [tab, setTab] = useState("overview");
  // The full record, kept with the row it belongs to: another row (Prev / Next) means "not loaded yet".
  const [full, setFull] = useState({ row: null });
  const current = full.row === row ? full : { status: "loading" };
  const loadedFor = useRef(null);
  // Performance (subtask 8): fetch the full record in the background shortly after the quick view opens, so
  // "Full details → Full record" usually shows at once (the loader is cached per record by the table).
  useEffect(() => {
    if (!loadRecord) return undefined;
    const t = setTimeout(() => loadRecord().catch(() => {}), 300);
    return () => clearTimeout(t);
  }, [loadRecord]);
  useEffect(() => {
    if (!expanded || tab !== "record" || !loadRecord || loadedFor.current === row) return;
    loadedFor.current = row;
    let live = true;
    loadRecord()
      .then((res) => live && setFull({ row, ...(res?.ok ? { status: "ok", record: res.record } : { status: "error", message: res?.message || "Could not load this record." }) }))
      .catch(() => live && setFull({ row, status: "error", message: "Could not load this record." }));
    return () => {
      live = false;
      if (loadedFor.current === row) loadedFor.current = null;
    };
  }, [expanded, tab, loadRecord, row]);
  const [shown, setShown] = useState(false);
  // After one of the table's own actions is clicked, the quick view steps aside (kept mounted, invisible, so a
  // pop-up the action opens, e.g. Create shipment or a confirmation, stays alive) and closes for good once no
  // such pop-up is open any more.
  const [handedOff, setHandedOff] = useState(false);
  // The table's own menu is drawn by the table; its counts (regular / red) decide the button layout.
  const ownRef = useRef(null);
  useLayoutEffect(() => {
    const box = ownRef.current;
    if (!box) return;
    const items = [...box.querySelectorAll("li")];
    const red = items.filter((li) => li.querySelector(".text-danger-ink")).length;
    box.dataset.wrapRegular = String(items.length - red >= 6);
    box.dataset.wrapRed = String(red >= 6);
  });
  const panel = useRef(null);

  // The list behind stays still: page scrolling is locked while the quick view is open (scroll position kept,
  // and the scrollbar's width reserved so the page does not shift sideways).
  useEffect(() => {
    const html = document.documentElement;
    const { overflow, paddingRight } = html.style;
    const bar = window.innerWidth - html.clientWidth;
    html.style.overflow = "hidden";
    if (bar > 0) html.style.paddingRight = `${bar}px`;
    return () => {
      html.style.overflow = overflow;
      html.style.paddingRight = paddingRight;
    };
  }, []);

  useEffect(() => {
    if (!handedOff) return undefined;
    let quiet = 0;
    const timer = setInterval(() => {
      const other = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].some((el) => !el.closest("[data-quick-view]"));
      quiet = other ? 0 : quiet + 1;
      if (quiet >= 2) onClose();
    }, 200);
    return () => clearInterval(timer);
  }, [handedOff, onClose]);

  // Slide in after mount; focus the panel so Esc / arrows work at once.
  useEffect(() => {
    const t = requestAnimationFrame(() => setShown(true));
    panel.current?.focus({ preventScroll: true });
    return () => cancelAnimationFrame(t);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      // Handed over to an action's own pop-up: its keys (Esc closes that pop-up) are not ours.
      if (handedOff || viewer || e.target.closest?.("input, textarea, select, [contenteditable]")) return;
      if (e.key === "Escape") onClose();
      else if ((e.key === "ArrowDown" || e.key === "j") && onNext) (e.preventDefault(), onNext());
      else if ((e.key === "ArrowUp" || e.key === "k") && onPrev) (e.preventDefault(), onPrev());
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, onNext, onPrev, handedOff, viewer]);

  if (typeof document === "undefined") return null;

  const ACTIONS = /^(actions?|manage|select)$/i;
  // The table's own action column, by key or by its "Actions" label (e.g. key "open" with a View Journey button).
  const isActionsCol = (c) => !/^select$/i.test(String(c.key)) && (ACTIONS.test(String(c.key)) || ACTIONS.test(typeof c.label === "string" ? c.label : ""));
  const ownActions = renderValue ? columns.find(isActionsCol) : null;
  const usable = columns.filter((c) => c.type !== "hidden" && c.key !== "__actions" && !(renderValue && (isActionsCol(c) || /^select$/i.test(String(c.key)))));
  const filled = (c) => (renderValue ? true : c.type === "journey" ? false : !isEmpty(row[c.key]));
  const show = (c) => (renderValue ? renderValue(c) : formatCellValue(c, row));
  // The picture (first image column with a value) is shown as an image, never as its link; the title is the
  // emphasised column, else the first text column (e.g. the product name, not the product image).
  const image = usable.find((c) => c.type === "image" && !isEmpty(row[c.key])) ?? usable.find((c) => isImageUrl(row[c.key]));
  const notPicture = (c) => c.type !== "image" && !isImageUrl(row[c.key]);
  const lead = usable.find((c) => c.emphasis && notPicture(c)) ?? usable.find(notPicture) ?? usable[0];
  const rest = usable.filter((c) => c !== lead && c !== image);
  const imageSrc = image ? String(Array.isArray(row[image.key]) ? row[image.key][0] : row[image.key]) : null;
  const status = rest.find((c) => c.type === "status" && keyKeys.includes(c.key)) ?? rest.find((c) => c.type === "status");
  const keyFields = rest.filter((c) => c !== status && keyKeys.includes(c.key) && filled(c));
  const moreFields = rest.filter((c) => c !== status && !keyKeys.includes(c.key) && filled(c));
  const pageHref = href ? resolveHref(href, row) : null;
  // Row actions other than the record's own page (that one is the main "Open full page" button).
  // Manage Orders / My Orders: a row whose page is an order shows the order's journey in the pop-up.
  const orderId = /^\/admin\/orders\/([^/?#]+)$/.exec(pageHref ?? "")?.[1];
  const journey = orderId ? <OrderJourney orderId={decodeURIComponent(orderId)} status={row.status} lines={row.lines} /> : null;
  const otherActions = actions.filter((a) => !(a.href && pageHref && resolveHref(a.href, row) === pageHref));

  return createPortal(
    <div data-quick-view="" className={cn("fixed inset-0 z-[70]", handedOff && "pointer-events-none invisible")} role="presentation">
      <button type="button" aria-label="Close quick view" onClick={onClose} className={cn("absolute inset-0 touch-none bg-ink/30 backdrop-blur-[1px] transition-opacity duration-200", shown ? "opacity-100" : "opacity-0")} />
      <section
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={`${expanded ? "Details" : "Quick view"}: ${lead && !renderValue ? String(formatCellValue(lead, row) ?? "") : "record"}`}
        className={cn(
          "absolute flex flex-col bg-surface shadow-2xl outline-none transition duration-200 ease-out",
          // Phone: bottom sheet. Tablet / desktop: a centred pop-up over the list.
          expanded
            ? // Detail modal: full screen on phones, a large centred pop-up from tablets up.
              "inset-0 rounded-none md:inset-x-auto md:inset-y-auto md:top-1/2 md:left-1/2 md:h-[min(90dvh,900px)] md:w-[min(1040px,calc(100vw-3rem))] md:-translate-x-1/2 md:rounded-2xl md:border md:border-line"
            : "inset-x-0 bottom-0 max-h-[85dvh] rounded-t-2xl md:inset-x-auto md:bottom-auto md:top-1/2 md:left-1/2 md:max-h-[min(80dvh,720px)] md:w-[min(560px,calc(100vw-3rem))] md:-translate-x-1/2 md:rounded-2xl md:border md:border-line",
          shown
            ? "translate-y-0 md:-translate-y-1/2 md:scale-100 md:opacity-100"
            : "translate-y-full md:-translate-y-[46%] md:scale-95 md:opacity-0",
        )}
      >
        {!expanded ? <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line md:hidden" aria-hidden /> : null}
        {/* Header: title, status, prev / next, close. */}
        <header className="flex items-start gap-3 border-b border-line px-4 py-3 sm:px-5">
          {imageSrc ? (
            <a href={imageSrc} target="_blank" rel="noopener noreferrer" className="shrink-0" title="Open the full image">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageSrc} alt={lead ? String(formatCellValue(lead, row) ?? "") : ""} className="size-16 rounded-lg border border-line bg-surface-muted object-contain sm:size-20" />
            </a>
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold tracking-wide text-ink-soft uppercase">
              <FieldLabel label={typeof lead?.label === "string" ? lead.label : "Record"} fieldKey={lead?.key} type={lead?.type} />
            </p>
            <h2 className="mt-0.5 text-lg leading-snug font-semibold break-words text-ink [&_.truncate]:whitespace-normal">{lead ? (show(lead) ?? "—") : "—"}</h2>
            {lead?.sub && row[lead.sub] ? <p className="text-sm text-ink-muted">{row[lead.sub]}</p> : null}
            {status && filled(status) ? (
              <div className="mt-1.5">
                {renderValue ? renderValue(status) : <Cell column={status} row={row} />}
              </div>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => toggleExpanded(!expanded)}
              className="mr-1 inline-flex items-center gap-1.5 rounded-lg border border-line p-1.5 text-xs font-medium whitespace-nowrap text-ink-soft transition hover:border-line-strong hover:text-ink sm:px-2.5"
              title={expanded ? "Back to the quick view" : "All the details of this record, on this page"}
              aria-label={expanded ? "Back to the quick view" : "Full details"}
            >
              {expanded ? <Minimize2 className="size-3.5" aria-hidden /> : <Maximize2 className="size-3.5" aria-hidden />}
              {/* Phones: icon only, so the title keeps its room. */}
              <span className="hidden sm:inline">{expanded ? "Quick view" : "Full details"}</span>
            </button>
            {position ? <span className="mr-1 hidden text-xs text-ink-muted tabular sm:inline">{position}</span> : null}
            <button type="button" onClick={onPrev} disabled={!onPrev} className="rounded-md p-1.5 text-ink-muted transition hover:bg-neutral-bg hover:text-ink disabled:opacity-30" aria-label="Previous record" title="Previous (↑)">
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <button type="button" onClick={onNext} disabled={!onNext} className="rounded-md p-1.5 text-ink-muted transition hover:bg-neutral-bg hover:text-ink disabled:opacity-30" aria-label="Next record" title="Next (↓)">
              <ChevronRight className="size-4" aria-hidden />
            </button>
            <button type="button" onClick={onClose} className="rounded-md p-1.5 text-ink-muted transition hover:bg-neutral-bg hover:text-ink" aria-label="Close" title="Close (Esc)">
              <X className="size-4" aria-hidden />
            </button>
          </div>
        </header>

        {expanded ? (
          <>
            <div role="tablist" aria-label="Detail sections" className="flex shrink-0 gap-1 overflow-x-auto border-b border-line px-3 sm:px-4">
              {[
                ["overview", "Overview", LayoutGrid, "text-brand-600"],
                ["details", `All details (${keyFields.length + moreFields.length})`, List, "text-sky-600"],
                ...(journey ? [["activity", "Order activity", History, "text-brand-600"]] : []),
                ...(loadRecord ? [["record", "Full record", Database, "text-violet-600"]] : []),
              ].map(([id, label, TabIcon, tone]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={cn("-mb-px inline-flex items-center gap-1.5 border-b-[3px] px-3 py-2.5 text-[15px] font-semibold whitespace-nowrap transition", tab === id ? "border-brand-600 text-brand-700" : "border-transparent text-ink-soft hover:text-ink")}
                >
                  <TabIcon className={cn("size-4 shrink-0", tone)} strokeWidth={2.25} aria-hidden />
                  {label}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-4 py-3 sm:px-6">
              {tab === "overview" ? (
                keyFields.length ? (
                  <dl className="grid grid-cols-1 gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
                    {keyFields.map((c) => (
                      <Field key={c.key} column={c} row={row} renderValue={renderValue} />
                    ))}
                  </dl>
                ) : (
                  <p className="py-4 text-sm text-ink-muted">No other details on this row.</p>
                )
              ) : tab === "activity" ? (
                journey
              ) : tab === "details" ? (
                <dl className="grid grid-cols-1 gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
                  {[...keyFields, ...moreFields].map((c) => (
                    <Field key={c.key} column={c} row={row} renderValue={renderValue} />
                  ))}
                </dl>
              ) : current.status === "loading" ? (
                <p className="flex items-center gap-2 py-8 text-sm text-ink-muted">
                  <Loader2 className="size-4 animate-spin" aria-hidden /> Loading the full record…
                </p>
              ) : current.status === "error" ? (
                <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-ink">{current.message}</p>
              ) : (
                <dl className="grid grid-cols-1 gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
                  {Object.entries(current.record ?? {})
                    .filter(([k]) => !HIDDEN_RECORD_KEY.test(k))
                    .map(([k, v]) => (
                      <div key={k} className={cn("min-w-0 py-2", ((typeof v === "string" && v.length > 160) || (Array.isArray(v) && v.some((x) => x && typeof x === "object"))) && "sm:col-span-2 lg:col-span-3")}>
                        <dt className="text-[12.5px] font-medium text-ink-soft">
                          <FieldLabel label={recordLabels[k] ?? columns.find((c) => c.key === k)?.label ?? (isLinkField(k, v) ? linkLabel(k) : humanize(k))} fieldKey={k} type={columns.find((c) => c.key === k)?.type} />
                        </dt>
                        <dd className="mt-1 min-w-0 text-[14.5px] leading-snug break-words text-ink">
                          {/* A link field (inventoryHref …): an "Open" link, not its raw address. */}
                          {isLinkField(k, v) ? <OpenLink href={v} onOpen={(url) => setViewer({ href: url, title: linkLabel(k) })} /> : <CopyField label={recordLabels[k] ?? humanize(k)}><RecordValue value={v} /></CopyField>}
                        </dd>
                      </div>
                    ))}
                </dl>
              )}
            </div>
          </>
        ) : (
        /* Key details, then everything else on request. */
        <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-4 py-2 sm:px-5">
          {keyFields.length ? (
            <dl className="grid grid-cols-1 gap-x-4 min-[400px]:grid-cols-2">
              {keyFields.map((c) => (
                <Field key={c.key} column={c} row={row} renderValue={renderValue} />
              ))}
            </dl>
          ) : (
            <p className="py-4 text-sm text-ink-muted">No other details on this row.</p>
          )}
          {moreFields.length ? (
            <div className="mt-2 border-t border-line pt-2">
              <button type="button" onClick={() => setMore(!more)} aria-expanded={more} className="flex w-full items-center justify-between py-1.5 text-sm font-medium text-brand-700">
                {more ? "Fewer details" : `More details (${moreFields.length})`}
                <ChevronDown className={cn("size-4 transition-transform", more && "rotate-180")} aria-hidden />
              </button>
              {more ? (
                <dl className="grid grid-cols-1 gap-x-4 min-[400px]:grid-cols-2">
                  {moreFields.map((c) => (
                    <Field key={c.key} column={c} row={row} renderValue={renderValue} />
                  ))}
                </dl>
              ) : null}
            </div>
          ) : null}
          {journey}
        </div>
        )}

        {/* Actions the role allows, and the record's own page. */}
        {actions.length || pageHref || ownActions ? (
          // "Open full page": a long full-width button on top. Below it, every action in ONE row (no scrollbar):
          // they share the width equally and a long label wraps to two short lines inside its own button.
          <footer className="space-y-2 border-t border-line px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
            {pageHref ? (
              <Link href={pageHref} onClick={() => onLeave?.()} className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3 text-sm font-semibold whitespace-nowrap text-white transition hover:bg-brand-700">
                Open full page
                <ExternalLink className="size-3.5 shrink-0" aria-hidden />
              </Link>
            ) : null}
            {ownActions ? (
              // The table's own actions (e.g. Open label / Sync / Cancel shipment) as one row of buttons. A menu that
              // the table shows as "Actions ▾" opens flat here (PopoverInlineContext). Clicking one hands over to it.
              <div
                ref={ownRef}
                onClickCapture={(e) => {
                  if (e.target.closest?.("button, a")) setHandedOff(true);
                }}
                className={cn(
                  "flex items-stretch gap-1.5 sm:gap-2",
                  "[&_[data-inline-menu]]:contents [&_ul]:flex [&_ul]:w-full [&_ul]:flex-wrap [&_ul]:items-stretch [&_ul]:gap-1.5 [&_ul]:p-0 sm:[&_ul]:gap-2 [&_li]:flex [&_li]:min-w-0 [&_li]:grow [&_li]:basis-0",
                  // 6+ buttons of one colour: 3 per line (a short last line fills its width).
                  "data-[wrap-regular=true]:[&_li:not(:has(.text-danger-ink))]:basis-[calc(33.333%-0.5rem)] data-[wrap-red=true]:[&_li:has(.text-danger-ink)]:basis-[calc(33.333%-0.5rem)]",
                  // Red (danger) actions on a second line: they come after an invisible full-width break.
                  "[&_li:has(>button.text-danger-ink)]:order-2 [&_ul:has(.text-danger-ink)]:before:order-1 [&_ul:has(.text-danger-ink)]:before:h-0 [&_ul:has(.text-danger-ink)]:before:basis-full [&_ul:has(.text-danger-ink)]:before:content-['']",
                  "[&_li>button]:inline-flex [&_li>button]:min-h-10 [&_li>button]:w-full [&_li>button]:items-center [&_li>button]:justify-center [&_li>button]:rounded-lg [&_li>button]:border [&_li>button]:border-line [&_li>button]:px-2 [&_li>button]:py-1.5 [&_li>button]:text-center [&_li>button]:text-xs [&_li>button]:leading-tight [&_li>button]:font-medium [&_li>button]:break-words sm:[&_li>button]:px-3 sm:[&_li>button]:text-sm",
                  "[&>button]:min-h-10 [&>button]:min-w-0 [&>button]:flex-1",
                  // Links (e.g. "View Journey") look and size like the buttons, label fully visible.
                  "[&>a]:inline-flex [&>a]:min-h-10 [&>a]:min-w-0 [&>a]:flex-1 [&>a]:items-center [&>a]:justify-center [&>a]:gap-1.5 [&>a]:text-sm [&>a]:whitespace-nowrap",
                )}
              >
                <PopoverInlineContext.Provider value>{renderValue(ownActions)}</PopoverInlineContext.Provider>
              </div>
            ) : null}
            {[otherActions.filter((x) => x.tone !== "danger"), otherActions.filter((x) => x.tone === "danger")]
              .flatMap((group) => rowsOf(group))
              .map((line, gi) => (
                // Regular actions first, red (danger) ones below; up to 5 per line, 3 per line when there are 6+.
                <div key={gi} className="flex items-stretch gap-1.5 sm:gap-2">
                  {line.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => onAction(a)}
                      className={cn(
                        "inline-flex min-h-10 min-w-0 flex-1 items-center justify-center rounded-lg border px-2 py-1.5 text-center text-xs leading-tight font-medium break-words transition sm:px-3 sm:text-sm",
                        a.tone === "danger" ? "border-danger-ink/30 text-danger-ink hover:bg-danger-bg" : "border-line text-ink-soft hover:border-line-strong hover:bg-surface-muted hover:text-ink",
                      )}
                    >
                      <ActionLabel label={a.label} />
                    </button>
                  ))}
                </div>
              ))}
          </footer>
        ) : null}
      </section>
      {viewer ? <LinkViewer href={viewer.href} title={viewer.title} onClose={() => setViewer(null)} /> : null}
    </div>,
    document.body,
  );
}
