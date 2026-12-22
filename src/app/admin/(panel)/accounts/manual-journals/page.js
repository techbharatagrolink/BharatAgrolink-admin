import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getJournals } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Input } from "@/components/ui/form";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "Manual Journals" };

export default async function ManualJournalsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Manual Journals" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getJournals({ ...params, source: "manual" }, user);
  const d = result.ok ? result.data : null;
  const pages = d ? Math.max(1, Math.ceil(d.total / d.limit)) : 1;
  const link = (page) => {
    const q = new URLSearchParams();
    for (const k of ["q", "from", "to"]) if (params[k]) q.set(k, String(params[k]));
    if (page > 1) q.set("page", String(page));
    return `${BOOKS}/manual-journals${q.size ? `?${q}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Manual Journals"
        description="Entries made by hand: opening balances, adjustments, provisions, write-offs, depreciation. Everything else is posted by the system rules."
        actions={user.role?.superAdmin && <ButtonLink href={`${BOOKS}/manual-journals/new`} variant="primary">+ New Journal</ButtonLink>}
      />
      <Card>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <label className="text-xs text-ink-muted">Search<Input name="q" defaultValue={params.q ?? ""} placeholder="JV no, reference, narration" className="mt-1 w-64" /></label>
          <label className="text-xs text-ink-muted">From<Input type="date" name="from" defaultValue={params.from ?? ""} className="mt-1" /></label>
          <label className="text-xs text-ink-muted">To<Input type="date" name="to" defaultValue={params.to ?? ""} className="mt-1" /></label>
          <Button type="submit" size="sm" variant="primary">Filter</Button>
          <ButtonLink href={`${BOOKS}/manual-journals`} size="sm">Clear</ButtonLink>
        </form>
        {!result.ok ? (
          <div className="p-4"><Notice tone="warning">{result.message}</Notice></div>
        ) : d.items.length === 0 ? (
          <EmptyState title="No manual journals" description="Use + New Journal for an entry no system rule makes." />
        ) : (
          <>
            <BooksTable>
              <thead>
                <tr>
                  <th className={th}>Date</th><th className={th}>Journal#</th><th className={th}>Reference</th><th className={th}>Narration</th>
                  <th className={th}>Status</th><th className={thR}>Amount (₹)</th><th className={th}>Created by</th>
                </tr>
              </thead>
              <tbody>
                {d.items.map((j) => (
                  <tr key={j.id} className={cn(j.status === "void" && "opacity-55")}>
                    <td className={cn(td, "whitespace-nowrap")}>{formatDate(j.entryDate)}</td>
                    <td className={td}><Link href={`${BOOKS}/journals/${j.id}`} className="text-[#408dfb] hover:underline">{j.journalNo}</Link></td>
                    <td className={cn(td, "text-xs")}>{j.reference ?? "—"}</td>
                    <td className={cn(td, "max-w-md text-xs text-ink-soft")}>{j.narration}</td>
                    <td className={td}>
                      <StatusBadge status={j.status} />
                      {j.reversedById && <Badge tone="warning" className="ml-1">Reversed</Badge>}
                    </td>
                    <td className={tdR}><Amount value={j.total} /></td>
                    <td className={cn(td, "text-xs")}>{j.createdBy?.name ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </BooksTable>
            <div className="flex items-center justify-between px-4 py-3 text-xs text-ink-muted">
              <span>{formatNumber(d.total)} journals · page {d.page} of {pages}</span>
              <span className="flex gap-2">
                {d.page > 1 && <ButtonLink href={link(d.page - 1)} size="xs">Previous</ButtonLink>}
                {d.page < pages && <ButtonLink href={link(d.page + 1)} size="xs">Next</ButtonLink>}
              </span>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
