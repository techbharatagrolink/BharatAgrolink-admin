import { checkPermission } from "@/lib/auth/session";
import { getAudit, getBooksSettings } from "@/lib/services/admin/finance-books";
import { DescriptionList, Notice, PageHeader } from "@/components/ui/page";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { LockDateForm } from "@/components/admin/finance/books/lock-date-form";
import { BOOKS, BOOKS_PERMISSION, BooksTable, BooksTabs, td, th } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "Books lock & audit" };

const ACTION_TONE = { post: "success", create: "info", reverse: "warning", void: "danger", lock: "warning", unlock: "neutral", update: "info", approve: "success" };

function summary(a) {
  const after = a.after && typeof a.after === "object" ? a.after : null;
  if (a.entity === "setting") return `Lock date ${a.before?.lockDate || "none"} → ${after?.lockDate || "none"}`;
  if (a.entity === "account") return after ? `${after.code} ${after.name}${after.isActive === false ? " (inactive)" : ""}` : "";
  if (after?.reversedBy) return `Reversed by ${after.reversedBy} on ${after.date}`;
  if (after?.reverses) return `Reverses ${after.reverses}`;
  if (after?.total != null) return `₹${after.total} · ${after.lines} lines · ${after.source}${after.sourceRef ? ` ${after.sourceRef}` : ""}`;
  return "";
}

export default async function BooksSettingsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Lock & Audit" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const superAdmin = Boolean(user.role?.superAdmin);
  const [settings, audit] = await Promise.all([getBooksSettings(user), superAdmin ? getAudit(params, user) : Promise.resolve(null)]);
  const page = Number.parseInt(params.page, 10) > 0 ? Number.parseInt(params.page, 10) : 1;

  return (
    <>
      <PageHeader title="Lock & Audit" description="Close finished periods and see every change made to the books." />
      <BooksTabs active="settings" />
      <Card className="mb-4">
        <CardHeader title="Period lock" description="Entries dated on or before the lock date cannot be posted or reversed. Corrections then go in an open period." />
        <div className="space-y-4 px-4 pb-4">
          {settings.ok ? (
            <>
              <DescriptionList
                items={[
                  { label: "Books start", value: settings.data.booksStart ? formatDate(settings.data.booksStart) : "—" },
                  { label: "Locked up to", value: settings.data.lockDate ? formatDate(settings.data.lockDate) : "Not locked" },
                ]}
              />
              {superAdmin ? <LockDateForm lockDate={settings.data.lockDate} /> : <p className="text-xs text-ink-muted">Only the Super Admin can change the lock date.</p>}
            </>
          ) : (
            <Notice tone="warning">{settings.message}</Notice>
          )}
        </div>
      </Card>
      {superAdmin && (
        <Card>
          <CardHeader title="Audit log" description="Append-only: who did what, when, from where, and why." />
          {!audit?.ok ? (
            <div className="p-4"><Notice tone="warning">{audit?.message}</Notice></div>
          ) : audit.data.length === 0 ? (
            <EmptyState title="No changes yet" />
          ) : (
            <>
              <BooksTable>
                <thead>
                  <tr>
                    <th className={th}>When</th>
                    <th className={th}>Who</th>
                    <th className={th}>Action</th>
                    <th className={th}>Item</th>
                    <th className={th}>Detail</th>
                    <th className={th}>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {audit.data.map((a) => (
                    <tr key={a.id}>
                      <td className={cn(td, "whitespace-nowrap text-xs")}>{formatDateTime(a.at)}</td>
                      <td className={cn(td, "text-xs")}>{a.admin?.name || "System"}<span className="block text-ink-muted">{a.ip}</span></td>
                      <td className={td}><Badge tone={ACTION_TONE[a.action] ?? "neutral"}>{a.action}</Badge></td>
                      <td className={cn(td, "text-xs")}>{a.entity === "journal" ? <a className="text-brand-700 hover:underline" href={`${BOOKS}/journals/${a.entityId}`}>Entry #{a.entityId}</a> : `${a.entity} ${a.entityId}`}</td>
                      <td className={cn(td, "text-xs text-ink-soft")}>{summary(a)}</td>
                      <td className={cn(td, "text-xs text-ink-soft")}>{a.reason ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </BooksTable>
              <div className="flex justify-end gap-2 px-4 py-3">
                {page > 1 && <ButtonLink size="xs" href={`${BOOKS}/settings?page=${page - 1}`}>Newer</ButtonLink>}
                {audit.data.length === 50 && <ButtonLink size="xs" href={`${BOOKS}/settings?page=${page + 1}`}>Older</ButtonLink>}
              </div>
            </>
          )}
        </Card>
      )}
    </>
  );
}
