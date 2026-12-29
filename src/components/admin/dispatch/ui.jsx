import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader, Timeline } from "@/components/ui/page";
import { ApiUnavailable, EmptyState, PermissionDenied } from "@/components/ui/states";
import { FilterForm } from "@/components/data-table/filter-form";
import { checkPermission } from "@/lib/auth/session";
import { formatDateTime, formatINR } from "@/lib/format";

/* Shared by the dispatch control screens (seller leave, dispatch, self-shipping, reconciliation, penalties, accountability). */

export const one = (v) => String((Array.isArray(v) ? v[0] : v) ?? "").trim();
export const pick = (allowed, v, fallback = "") => (allowed.includes(one(v)) ? one(v) : fallback);
export const day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(one(v)) ? one(v) : "");
export const pageNo = (v) => Math.max(1, Math.floor(Number(one(v))) || 1);
export const recordId = (v) => (/^\d{1,9}$/.test(one(v)) ? one(v) : "");
/** Today in India, YYYY-MM-DD. */
export const istToday = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
export const when = (v) => (v ? formatDateTime(v) : "—");
export const money = (v) => (v == null ? "—" : formatINR(v));
/** "/admin/x?tab=…" without empty values. */
export const link = (path, params) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== "" && v != null && v !== false));
  return q.size ? `${path}?${q}` : path;
};

export async function dispatchPage({ permission, title, description }) {
  const { user, allowed } = await checkPermission(permission);
  return { user, denied: allowed ? null : (<><PageHeader title={title} /><PermissionDenied module={title} /></>), header: (actions) => <PageHeader title={title} description={description} actions={actions} /> };
}

export function LoadError({ error, what }) {
  return <ApiUnavailable error={error} what={what} />;
}

/**
 * What an empty list says: how the page fills, and where to go next. When a search or filter is on, that is the reason
 * instead, with a link that clears it.
 */
export function blank({ title, description, href, linkLabel, filtered, clearHref }) {
  if (filtered) return <EmptyState title="Nothing matches your search" description="Try other words or dates." action={<ButtonLink size="sm" href={clearHref}>Clear the search</ButtonLink>} />;
  return <EmptyState title={title} description={description} action={href ? <ButtonLink size="sm" href={href}>{linkLabel}</ButtonLink> : null} />;
}

const LABELS = {
  pending: ["Pending", "warning"], on_hold: ["On hold", "info"], approved: ["Approved", "success"], rejected: ["Rejected", "danger"], cancelled: ["Cancelled", "neutral"], completed: ["Completed", "neutral"],
  upcoming: ["Approved, upcoming", "info"], on_leave: ["On leave", "danger"], awaiting_reactivation: ["Waiting to reactivate", "warning"],
  handed_over: ["Handed over", "success"], alternate_plan: ["Alternate plan", "info"], closed: ["Closed", "neutral"],
  requested: ["Requested", "warning"], cancel_pending: ["Cancelling original", "warning"], ready_for_approval: ["Ready for approval", "info"], shipped: ["Proof received", "info"], verified: ["Verified", "success"],
  not_requested: ["Not requested", "neutral"], partial: ["Partly received", "warning"], received: ["Received", "success"], denied: ["Denied", "danger"],
  draft: ["Draft", "neutral"], submitted: ["Submitted", "warning"], paid: ["Paid", "success"],
  notice_sent: ["Notice sent", "info"], appealed: ["Appealed", "warning"], posted: ["Deducted", "success"], dismissed: ["Dismissed", "neutral"],
  open: ["Open", "danger"], resolved: ["Resolved", "success"],
};
export const statusText = (s) => LABELS[s]?.[0] ?? String(s ?? "").replaceAll("_", " ");
export function Status({ value, label }) {
  if (!value) return <span className="text-ink-muted">—</span>;
  return <Badge tone={LABELS[value]?.[1] ?? "neutral"}>{label ?? statusText(value)}</Badge>;
}

export function OrderLink({ id }) {
  return (
    <Link href={`/admin/orders/${encodeURIComponent(id)}`} className="font-medium text-brand-700 hover:underline">
      {id}
    </Link>
  );
}
export function FileLink({ href, children = "Open file" }) {
  if (!/^https?:\/\//i.test(href ?? "")) return <span className="text-ink-muted">—</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-brand-700 hover:underline">
      {children}
    </a>
  );
}

export function Block({ title, children, actions }) {
  return (
    <section className="border-t border-line py-4 first:border-t-0 first:pt-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

const detailText = (d) => (d ? Object.entries(d).filter(([, v]) => v !== "" && v != null && typeof v !== "object").map(([k, v]) => `${k.replace(/([A-Z])/g, " $1").toLowerCase()}: ${v}`).join(" · ") : "");
export function History({ rows = [] }) {
  return <Timeline items={rows.map((h, i) => ({ id: i, title: h.action, description: detailText(h.detail), meta: `${h.by || "System"} · ${when(h.at)}` }))} />;
}

export function SearchForm({ action, hidden = {}, q, placeholder, children, clearHref }) {
  return (
    <FilterForm action={action} className="mb-4 flex flex-wrap items-end gap-2">
      {Object.entries(hidden).filter(([, v]) => v).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <input name="q" defaultValue={q} placeholder={placeholder} aria-label={placeholder} maxLength={80} className="h-9 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink sm:w-72" />
      {children}
      <button type="submit" className="h-9 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white">Search</button>
      <Link href={clearHref} className="h-9 px-2 text-sm leading-9 text-ink-muted hover:text-ink">Clear</Link>
    </FilterForm>
  );
}

export function Pager({ data, href }) {
  const pages = Math.ceil(data.total / data.pageSize);
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm">
      <span className="text-ink-muted">Page {data.page} of {pages} · {data.total} rows</span>
      <div className="flex gap-2">
        {data.page > 1 ? <ButtonLink size="sm" href={href(data.page - 1)}>Previous</ButtonLink> : null}
        {data.page < pages ? <ButtonLink size="sm" href={href(data.page + 1)}>Next</ButtonLink> : null}
      </div>
    </div>
  );
}
