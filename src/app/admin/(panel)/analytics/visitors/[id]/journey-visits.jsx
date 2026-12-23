"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Heart,
  LogIn,
  MapPin,
  MessageCircle,
  Monitor,
  MousePointerClick,
  PackageCheck,
  Search,
  ShoppingCart,
  Smartphone,
  Ticket,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { SmartSearchField } from "@/components/ui/smart-search-field";
import { smartMatch } from "@/lib/smart-search";

/**
 * Interactive list of a visitor's visits (Visitor Journey card). The server page prepares every label, link and
 * time; this component only handles opening / closing visits, the action-type filter and the text search.
 */

const FILTERS = [
  { value: "all", label: "All Actions" },
  { value: "products", label: "Products" },
  { value: "searches", label: "Searches" },
  { value: "cart", label: "Cart & Checkout" },
  { value: "orders", label: "Orders" },
  { value: "problems", label: "Problems" },
  { value: "pages", label: "Pages" },
];

const CHIP_TONES = {
  neutral: "border-line bg-surface text-ink-soft",
  info: "border-info-ink/30 bg-info-bg text-info-ink",
  warning: "border-warning-ink/30 bg-warning-bg text-warning-ink",
  danger: "border-danger-ink/30 bg-danger-bg text-danger-ink",
  success: "border-success-ink/30 bg-success-bg text-success-ink",
};
const DOT_TONES = {
  neutral: "bg-surface-muted text-ink-soft ring-line",
  info: "bg-info-bg text-info-ink ring-info-ink/30",
  warning: "bg-warning-bg text-warning-ink ring-warning-ink/30",
  danger: "bg-danger-bg text-danger-ink ring-danger-ink/30",
  success: "bg-success-bg text-success-ink ring-success-ink/30",
};

/** Icon of an action. */
function iconKey(event) {
  if (event === "purchase") return "order";
  if (/failed|zero_results|unavailable|out_of_stock|dismissed/.test(event))
    return "problem";
  if (/search/.test(event)) return "search";
  if (/payment/.test(event)) return "payment";
  if (/cart|checkout/.test(event)) return "cart";
  if (/wishlist/.test(event)) return "wishlist";
  if (/coupon/.test(event)) return "coupon";
  if (event === "pincode_check") return "pincode";
  if (/login|sign_up|logout|register/.test(event)) return "login";
  if (event === "contact_click") return "contact";
  if (/item/.test(event)) return "product";
  if (event === "page_view") return "page";
  return "other";
}

function EventIcon({ event, className }) {
  const p = { className, "aria-hidden": true };
  switch (iconKey(event)) {
    case "order":
      return <PackageCheck {...p} />;
    case "problem":
      return <AlertTriangle {...p} />;
    case "search":
      return <Search {...p} />;
    case "payment":
      return <CreditCard {...p} />;
    case "cart":
      return <ShoppingCart {...p} />;
    case "wishlist":
      return <Heart {...p} />;
    case "coupon":
      return <Ticket {...p} />;
    case "pincode":
      return <MapPin {...p} />;
    case "login":
      return <LogIn {...p} />;
    case "contact":
      return <MessageCircle {...p} />;
    case "product":
      return <Eye {...p} />;
    case "page":
      return <FileText {...p} />;
    default:
      return <MousePointerClick {...p} />;
  }
}

function Target({ link, className, children, title }) {
  return link.external ? (
    <a
      href={link.href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      title={title}
    >
      {children}
    </a>
  ) : (
    <Link href={link.href} className={className} title={title}>
      {children}
    </Link>
  );
}

function StepChip({ step, dim }) {
  const cls = cn(
    "inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-micro font-medium transition-opacity sm:max-w-64",
    CHIP_TONES[step.tone],
    dim && "opacity-35",
  );
  const body = (
    <>
      <EventIcon event={step.event} className="size-3 shrink-0" />
      <span className="truncate">{step.label}</span>
      {step.count > 1 && (
        <span className="shrink-0 rounded-full bg-black/5 px-1 text-micro">
          ×{step.count}
        </span>
      )}
      {step.link?.external && (
        <ExternalLink className="size-2.5 shrink-0" aria-hidden />
      )}
    </>
  );
  return step.link ? (
    <Target
      link={step.link}
      className={cn(
        cls,
        "hover:-translate-y-px hover:shadow-sm hover:brightness-95",
      )}
      title={`${step.link.label}: ${step.label}`}
    >
      {body}
    </Target>
  ) : (
    <span className={cls} title={step.label}>
      {body}
    </span>
  );
}

function Meta({ icon: Icon, children }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-surface-muted px-1.5 py-0.5 text-micro text-ink-soft">
      <Icon className="size-3 text-ink-muted" aria-hidden />
      {children}
    </span>
  );
}

const matches = (item, filter, text) =>
  (filter === "all" || item.kinds.includes(filter)) &&
  smartMatch([item.label, item.detail], text);

export function JourneyVisits({ visits, initialOpen }) {
  const [open, setOpen] = useState(
    () =>
      new Set(
        initialOpen ? [initialOpen] : visits[0] ? [visits[0].sessionId] : [],
      ),
  );
  const [fullPath, setFullPath] = useState(() => new Set());
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const text = query.trim().toLowerCase();
  const filtering = filter !== "all" || Boolean(text);

  const counts = useMemo(() => {
    const c = Object.fromEntries(FILTERS.map((f) => [f.value, 0]));
    for (const v of visits)
      for (const e of v.events) {
        c.all += 1;
        for (const k of e.kinds) if (k in c) c[k] += 1;
      }
    return c;
  }, [visits]);

  const shownVisits = useMemo(
    () =>
      visits
        .map((v) => ({
          ...v,
          hits: filtering
            ? v.events.filter((e) => matches(e, filter, text))
            : v.events,
        }))
        .filter((v) => !filtering || v.hits.length),
    [visits, filter, text, filtering],
  );

  const toggle = (id) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allOpen =
    shownVisits.length > 0 && shownVisits.every((v) => open.has(v.sessionId));

  return (
    <div>
      {/* Toolbar: filter by action type, find text, open / close every visit. */}
      <div className="flex flex-col gap-2 border-b border-line px-4 py-3 lg:flex-row lg:items-center">
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Show actions"
        >
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              aria-pressed={filter === f.value}
              disabled={f.value !== "all" && !counts[f.value]}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                filter === f.value
                  ? "border-brand-600 bg-brand-600 text-brand-fg"
                  : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink",
              )}
            >
              {f.label}
              <span
                className={cn(
                  "rounded-full px-1.5 text-micro tabular",
                  filter === f.value ? "bg-white/20" : "bg-surface-muted",
                )}
              >
                {counts[f.value]}
              </span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 lg:ml-auto">
          <label className="relative flex-1 lg:w-56 lg:flex-none">
            <span className="sr-only">Find in journey</span>
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-muted"
              aria-hidden
            />
            <SmartSearchField
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find product, search term, order…"
              className="h-8 w-full rounded-md border border-line-strong bg-surface pr-7 pl-8 text-xs text-ink outline-none focus:border-brand-600"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-0.5 text-ink-muted hover:text-ink"
                aria-label="Clear"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            )}
          </label>
          <button
            type="button"
            onClick={() =>
              setOpen(
                allOpen
                  ? new Set()
                  : new Set(shownVisits.map((v) => v.sessionId)),
              )
            }
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2.5 text-xs font-medium text-ink-soft hover:text-ink"
          >
            {allOpen ? (
              <ChevronsDownUp className="size-3.5" aria-hidden />
            ) : (
              <ChevronsUpDown className="size-3.5" aria-hidden />
            )}
            {allOpen ? "Collapse All" : "Expand All"}
          </button>
        </div>
      </div>

      {filtering && (
        <p className="border-b border-line bg-brand-50/40 px-4 py-1.5 text-xs text-ink-soft">
          {shownVisits.reduce((n, v) => n + v.hits.length, 0)} matching actions
          in {shownVisits.length} of {visits.length} visits.{" "}
          <button
            type="button"
            className="font-medium text-brand-700 hover:underline"
            onClick={() => {
              setFilter("all");
              setQuery("");
            }}
          >
            Clear filter
          </button>
        </p>
      )}

      {shownVisits.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-ink-muted">
          No action matches this filter.
        </p>
      ) : (
        <ol className="relative px-2 py-2 sm:px-4">
          {shownVisits.map((v, i) => {
            const isOpen = open.has(v.sessionId);
            const showAll = fullPath.has(v.sessionId);
            const path = showAll ? v.steps : v.steps.slice(0, 12);
            return (
              <li
                key={v.sessionId}
                id={`visit-${v.sessionId}`}
                className="relative scroll-mt-24 pl-9 sm:pl-11"
              >
                {/* Visit number on a vertical line joining the visits. */}
                {i < shownVisits.length - 1 && (
                  <span
                    className="absolute top-9 bottom-0 left-[15px] w-px bg-line sm:left-[19px]"
                    aria-hidden
                  />
                )}
                <span
                  className={cn(
                    "absolute top-3 left-0 flex size-8 items-center justify-center rounded-full text-xs font-bold ring-4 ring-surface sm:left-1 sm:size-8",
                    v.outcome.tone === "success"
                      ? "bg-success-ink text-white"
                      : v.outcome.tone === "warning"
                        ? "bg-warning-ink text-white"
                        : v.outcome.tone === "danger"
                          ? "bg-danger text-white"
                          : "bg-ink-muted text-white",
                  )}
                  aria-hidden
                >
                  {v.no}
                </span>

                <div
                  className={cn(
                    "mb-2 rounded-xl border transition-colors",
                    isOpen
                      ? "border-brand-600/40 bg-surface shadow-[var(--shadow-card)]"
                      : "border-transparent hover:border-line hover:bg-surface-muted/50",
                  )}
                >
                  <div
                    className="flex cursor-pointer flex-col gap-2 px-3 py-2.5"
                    onClick={(e) => {
                      if (!e.target.closest("a,button")) toggle(v.sessionId);
                    }}
                  >
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <button
                        type="button"
                        onClick={() => toggle(v.sessionId)}
                        aria-expanded={isOpen}
                        aria-controls={`steps-${v.sessionId}`}
                        className="inline-flex items-center gap-1.5 text-left"
                      >
                        <ChevronDown
                          className={cn(
                            "size-4 text-ink-muted transition-transform",
                            !isOpen && "-rotate-90",
                          )}
                          aria-hidden
                        />
                        <span className="text-sm font-semibold text-ink">
                          Visit {v.no}
                        </span>
                        <span className="text-xs text-ink-soft">{v.start}</span>
                      </button>
                      <Badge tone={v.outcome.tone}>{v.outcome.label}</Badge>
                      <span className="flex flex-wrap gap-1">
                        <Meta icon={Clock}>{v.duration}</Meta>
                        <Meta icon={Globe}>{v.source}</Meta>
                        {v.device && (
                          <Meta
                            icon={
                              /mobile/i.test(v.device) ? Smartphone : Monitor
                            }
                          >
                            {v.device}
                          </Meta>
                        )}
                        <Meta icon={MousePointerClick}>
                          {v.actions} actions
                        </Meta>
                      </span>
                      <button
                        type="button"
                        onClick={() => toggle(v.sessionId)}
                        className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50"
                      >
                        {isOpen ? "Hide Steps" : "View Steps"}
                        <ChevronRight
                          className={cn(
                            "size-3.5 transition-transform",
                            isOpen && "rotate-90",
                          )}
                          aria-hidden
                        />
                      </button>
                    </div>

                    {/* The journey path: key steps of the visit, each clickable. */}
                    <div className="flex flex-wrap items-center gap-1">
                      {path.map((st, k) => (
                        <span
                          key={st.key}
                          className="inline-flex max-w-full items-center gap-1"
                        >
                          {k > 0 && (
                            <ChevronRight
                              className="size-3 shrink-0 text-ink-muted"
                              aria-hidden
                            />
                          )}
                          <StepChip
                            step={st}
                            dim={filtering && !matches(st, filter, text)}
                          />
                        </span>
                      ))}
                      {v.steps.length > 12 && (
                        <button
                          type="button"
                          onClick={() =>
                            setFullPath((prev) => {
                              const next = new Set(prev);
                              if (next.has(v.sessionId))
                                next.delete(v.sessionId);
                              else next.add(v.sessionId);
                              return next;
                            })
                          }
                          className="rounded-full border border-dashed border-line-strong px-2 py-0.5 text-micro font-medium text-brand-700 hover:bg-brand-50"
                        >
                          {showAll
                            ? "Show less"
                            : `+${v.steps.length - 12} more steps`}
                        </button>
                      )}
                      {v.steps.length === 0 && (
                        <span className="text-micro text-ink-muted">
                          No key steps recorded
                        </span>
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <ol
                      id={`steps-${v.sessionId}`}
                      className="relative border-t border-line/70 px-3 py-2"
                    >
                      {v.hits.length === 0 && (
                        <li className="py-3 text-center text-xs text-ink-muted">
                          No matching actions in this visit.
                        </li>
                      )}
                      {v.hits.map((e, k) => {
                        return (
                          <li
                            key={e.eventId}
                            className="group/step relative grid grid-cols-[28px_minmax(0,1fr)] gap-x-2 py-1 sm:grid-cols-[72px_28px_minmax(0,1fr)_auto]"
                          >
                            <span className="hidden pt-1 text-right text-micro text-ink-muted tabular sm:block">
                              {e.time}
                              {e.gap && (
                                <span className="block text-micro text-ink-muted/80">
                                  {e.gap}
                                </span>
                              )}
                            </span>
                            <span className="relative flex justify-center">
                              {k < v.hits.length - 1 && (
                                <span
                                  className="absolute top-7 -bottom-1 w-px bg-line"
                                  aria-hidden
                                />
                              )}
                              <span
                                className={cn(
                                  "relative flex size-6 items-center justify-center rounded-full ring-1",
                                  DOT_TONES[e.tone],
                                )}
                              >
                                <EventIcon event={e.event} className="size-3" />
                              </span>
                            </span>
                            <span className="min-w-0 rounded-md px-1.5 py-0.5 group-hover/step:bg-surface-muted/70">
                              <span className="block text-sm font-medium text-ink">
                                {e.label}
                                <span className="pl-2 text-micro font-normal text-ink-muted tabular sm:hidden">
                                  {e.time}
                                </span>
                              </span>
                              {e.detail && (
                                <span className="block text-xs break-words text-ink-soft">
                                  {e.detail}
                                </span>
                              )}
                              {e.link && (
                                <Target
                                  link={e.link}
                                  className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline sm:hidden"
                                >
                                  {e.link.label}
                                  {e.link.external ? (
                                    <ExternalLink
                                      className="size-3"
                                      aria-hidden
                                    />
                                  ) : (
                                    <ChevronRight
                                      className="size-3"
                                      aria-hidden
                                    />
                                  )}
                                </Target>
                              )}
                            </span>
                            {e.link ? (
                              <Target
                                link={e.link}
                                className="hidden h-7 shrink-0 items-center gap-1 self-start rounded-md border border-line px-2 text-xs font-medium text-brand-700 opacity-80 transition hover:border-brand-600 hover:bg-brand-50 hover:opacity-100 sm:inline-flex"
                              >
                                {e.link.label}
                                {e.link.external ? (
                                  <ExternalLink
                                    className="size-3"
                                    aria-hidden
                                  />
                                ) : (
                                  <ChevronRight
                                    className="size-3"
                                    aria-hidden
                                  />
                                )}
                              </Target>
                            ) : (
                              <span className="hidden sm:block" />
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
