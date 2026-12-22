import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getAuditTrail } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS, BOOKS_PERMISSION, BooksTable, sourceLabel, td, tdR, th, thR, ZStatus } from "@/components/admin/finance/books/books-parts";
import { PeriodForm, REPORTS, ReportTitle } from "@/components/admin/finance/books/report-parts";

export const metadata = { title: "Activity Logs & Audit Trail" };

/* Zoho's Activity Logs & Audit Trail: every change made to the books, newest first, with the transaction it touched. */

const ACTION_LABEL = { post: "Created", create: "Created", update: "Edited", reverse: "Reversed", void: "Voided", approve: "Approved", lock: "Locked", unlock: "Unlocked", auto_post_on: "Turned on", auto_post_off: "Turned off" };
const ACTION_TONE = { post: "success", create: "success", update: "info", reverse: "warning", void: "danger", approve: "success", lock: "warning" };
const KEEP = ["from", "to", "entity", "action", "user", "q"];
const PURCHASE_PATH = { expense: "purchases/expenses", bill: "purchases/bills", vendor_payment: "purchases/payments", vendor_credit: "purchases/vendor-credits", vendor: "purchases/vendors" };

function txnHref(r) {
  if (r.entity === "journal") return `${BOOKS}/journals/${r.entityId}`;
  if (PURCHASE_PATH[r.entity]) return `${BOOKS}/${PURCHASE_PATH[r.entity]}/${r.entityId}`;
  return null;
}

export default async function AuditTrailPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Activity Logs & Audit Trail" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getAuditTrail(params, user);
  const d = result.ok ? result.data : null;
  const pages = d ? Math.max(1, Math.ceil(d.total / d.limit)) : 1;
  const query = (extra = {}) => {
    const q = new URLSearchParams();
    for (const k of KEEP) if (params[k]) q.set(k, params[k]);
    for (const [k, v] of Object.entries(extra)) if (v) q.set(k, String(v));
    return q.toString();
  };
  const csv = `/admin/accounts/report-export?report=audit-trail&${query({ from: d?.from, to: d?.to })}`;

  return (
    <>
      <PageHeader
        title="Activity Logs & Audit Trail"
        description="Every change to the books: entries created, edited, reversed or voided, by a person or an automatic rule, with what changed."
        actions={<ButtonLink href={csv} prefetch={false}>Export CSV</ButtonLink>}
      />
      <Card>
        <PeriodForm path={`${REPORTS}/audit-trail`} params={params} extra={{ entity: params.entity, action: params.action, user: params.user, q: params.q }}>
          {d && (
            <>
              <label className="text-xs text-ink-muted">Transaction type
                <Select name="entity" defaultValue={params.entity ?? ""} className="mt-1 w-44">
                  <option value="">All</option>
                  {d.facets.entities.map((e) => <option key={e.value} value={e.value}>{e.label} ({e.count})</option>)}
                </Select>
              </label>
              <label className="text-xs text-ink-muted">Action
                <Select name="action" defaultValue={params.action ?? ""} className="mt-1 w-36">
                  <option value="">All</option>
                  {d.facets.actions.map((a) => <option key={a.value} value={a.value}>{ACTION_LABEL[a.value] ?? a.value} ({a.count})</option>)}
                </Select>
              </label>
              <label className="text-xs text-ink-muted">Done by
                <Select name="user" defaultValue={params.user ?? ""} className="mt-1 w-52">
                  <option value="">All users</option>
                  {d.facets.users.map((u) => <option key={u.value} value={u.value}>{u.value} ({u.count})</option>)}
                </Select>
              </label>
              <label className="text-xs text-ink-muted">Search<Input name="q" defaultValue={params.q ?? ""} placeholder="JV#, reference, reason" className="mt-1 w-48" /></label>
            </>
          )}
        </PeriodForm>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : d.rows.length === 0 ? (
          <EmptyState title="No activity" description="Nothing was changed in the books in this period." />
        ) : (
          <>
            <ReportTitle title="Activity Logs & Audit Trail" from={d.from} to={d.to} basis={null} />
            <BooksTable>
              <thead>
                <tr>
                  <th className={th}>Date &amp; Time</th><th className={th}>Transaction Date</th><th className={th}>Transaction#</th><th className={th}>Type</th>
                  <th className={th}>Details</th><th className={thR}>Amount (₹)</th><th className={th}>Action</th><th className={th}>Done By</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.map((r) => {
                  const href = txnHref(r);
                  return (
                    <tr key={r.id}>
                      <td className={cn(td, "whitespace-nowrap text-ink-muted")}>{formatDateTime(r.at)}</td>
                      <td className={cn(td, "whitespace-nowrap")}>{r.txnDate ? formatDate(r.txnDate) : "—"}</td>
                      <td className={cn(td, "whitespace-nowrap")}>{href ? <Link href={href} className="text-[#408dfb] hover:underline">{r.txnNo ?? `#${r.entityId}`}</Link> : (r.txnNo ?? r.entityId)}</td>
                      <td className={cn(td, "whitespace-nowrap")}>{r.entityLabel}{r.source ? <div className="text-xs text-ink-muted">{sourceLabel(r.source)}</div> : null}</td>
                      <td className={cn(td, "max-w-md text-xs")}>
                        {r.party && <div className="text-ink">{r.party}</div>}
                        {r.narration && <div className="text-ink-soft">{r.narration}</div>}
                        {r.reference && <div className="text-ink-muted">Ref {r.reference}</div>}
                        {r.reason && <div className="text-warning-ink">Reason: {r.reason}</div>}
                        {r.changes.length > 0 && (
                          <details className="mt-1">
                            <summary className="cursor-pointer text-[#408dfb]">{r.changes.length} change{r.changes.length === 1 ? "" : "s"}</summary>
                            <ul className="mt-1 space-y-0.5">
                              {r.changes.map((c) => <li key={c.field}><span className="text-ink-muted">{c.field}:</span> {String(c.from ?? "—")} → <strong>{String(c.to ?? "—")}</strong></li>)}
                            </ul>
                          </details>
                        )}
                      </td>
                      <td className={tdR}>{r.amount !== null ? <Amount value={r.amount} /> : ""}</td>
                      <td className={td}><ZStatus tone={ACTION_TONE[r.action] ?? "neutral"}>{ACTION_LABEL[r.action] ?? r.action}</ZStatus></td>
                      <td className={cn(td, "text-xs")}>{r.by}</td>
                    </tr>
                  );
                })}
              </tbody>
            </BooksTable>
            <div className="flex items-center justify-between px-4 py-3 text-xs text-ink-muted">
              <span>{formatNumber(d.total)} changes · page {d.page} of {pages}</span>
              <span className="flex gap-2">
                {d.page > 1 && <ButtonLink href={`${REPORTS}/audit-trail?${query({ page: d.page - 1 })}`} size="xs">Previous</ButtonLink>}
                {d.page < pages && <ButtonLink href={`${REPORTS}/audit-trail?${query({ page: d.page + 1 })}`} size="xs">Next</ButtonLink>}
              </span>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
