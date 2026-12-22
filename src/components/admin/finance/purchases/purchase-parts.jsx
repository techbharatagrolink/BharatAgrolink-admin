import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import { BOOKS, ZStatus, money } from "@/components/admin/finance/books/books-parts";

/* Server-side bits shared by the Purchases pages. */

export const PURCHASES = `${BOOKS}/purchases`;

const STATUS = {
  open: ["Open", "info"], partially_paid: ["Partially Paid", "warning"], paid: ["Paid", "success"], void: ["Void", "neutral"],
  active: ["Active", "success"], overdue: ["Overdue", "danger"], closed: ["Closed", "success"],
};

export function StatusBadge({ status, dueDate }) {
  const overdue = ["open", "partially_paid"].includes(status) && dueDate && String(dueDate) < new Date().toISOString().slice(0, 10);
  const [label, tone] = STATUS[overdue ? "overdue" : status] ?? [status, "neutral"];
  return <ZStatus tone={tone}>{label}</ZStatus>;
}

export const rupee = (v) => `₹${money(v) === "—" ? "0.00" : money(v)}`;

export function JournalLink({ id, no }) {
  if (!id) return <span className="text-ink-muted">—</span>;
  return <Link href={`${BOOKS}/journals/${id}`} className="text-[#408dfb] hover:underline">{no ?? `#${id}`}</Link>;
}

export function HistoryList({ result }) {
  if (!result?.ok) return <p className="text-sm text-ink-muted">{result?.message ?? "No history."}</p>;
  const rows = result.data.rows ?? result.data.items ?? result.data;
  if (!Array.isArray(rows) || rows.length === 0) return <p className="text-sm text-ink-muted">No history yet.</p>;
  return (
    <ul className="space-y-2 text-sm">
      {rows.map((h) => (
        <li key={h.id} className="border-l-2 border-line pl-3">
          <span className="font-medium capitalize text-ink">{h.action}</span>
          <span className="ml-2 text-xs text-ink-muted">{h.admin?.name ?? ""} · {formatDate(h.createdAt ?? h.at)}</span>
          {h.reason && <p className="text-xs text-ink-soft">Reason: {h.reason}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Previous / next links for a paged list ({ page, limit, total }). */
export function Pager({ data, href }) {
  if (!data || data.total <= data.limit) return null;
  const last = Math.ceil(data.total / data.limit);
  return (
    <div className="flex items-center justify-end gap-3 px-4 py-3 text-sm">
      <span className="text-ink-muted">Page {data.page} of {last} · {data.total} records</span>
      {data.page > 1 && <Link href={href(data.page - 1)} className="text-[#408dfb] hover:underline">← Prev</Link>}
      {data.page < last && <Link href={href(data.page + 1)} className="text-[#408dfb] hover:underline">Next →</Link>}
    </div>
  );
}

/** Builds a list URL that keeps the current filters. */
export function listHref(base, params, extra = {}) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...extra })) {
    if ((typeof v === "string" && v !== "") || typeof v === "number") q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

export function Field({ label, children }) {
  return (
    <div className="grid grid-cols-[170px_1fr] gap-4 py-1.5 text-sm">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-ink">{children ?? "—"}</dd>
    </div>
  );
}
