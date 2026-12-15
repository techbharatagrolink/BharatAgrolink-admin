import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getDayBook } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/form";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS, BOOKS_PERMISSION, BooksTable, sourceLabel, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { PeriodForm, REPORTS, ReportTitle } from "@/components/admin/finance/books/report-parts";

export const metadata = { title: "Day Book" };

export default async function DayBookPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Day Book" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getDayBook(params, user);
  const d = result.ok ? result.data : null;
  const pages = d ? Math.max(1, Math.ceil(d.total / d.limit)) : 1;
  const link = (page) => {
    const q = new URLSearchParams();
    for (const k of ["from", "to", "source"]) if (params[k]) q.set(k, params[k]);
    if (page > 1) q.set("page", String(page));
    return `${REPORTS}/day-book?${q}`;
  };

  return (
    <>
      <PageHeader title="Day Book" description="Every posted entry of the period with its debit and credit lines, in date order (also Zoho's Journal Report)." />
      <Card>
        <PeriodForm path={`${REPORTS}/day-book`} params={params} extra={{ source: params.source ?? "" }}>
          {d && (
            <label className="text-xs text-ink-muted">Entry type
              <Select name="source" defaultValue={params.source ?? ""} className="mt-1 w-52">
                <option value="">All</option>
                {d.sources.map((s) => <option key={s.source} value={s.source}>{sourceLabel(s.source)} ({s.count})</option>)}
              </Select>
            </label>
          )}
        </PeriodForm>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : d.journals.length === 0 ? (
          <EmptyState title="No entries" description="Nothing was posted in this period." />
        ) : (
          <>
            <ReportTitle title="Day Book" from={d.from} to={d.to} />
            <BooksTable>
              <thead>
                <tr><th className={th}>Date</th><th className={th}>Entry</th><th className={th}>Account</th><th className={thR}>Debit (₹)</th><th className={thR}>Credit (₹)</th></tr>
              </thead>
              <tbody>
                {d.journals.map((j) => j.lines.map((l, i) => (
                  <tr key={`${j.id}-${i}`} className={cn(i === 0 && "border-t-2 border-line")}>
                    <td className={cn(td, "whitespace-nowrap text-ink-muted")}>{i === 0 ? formatDate(j.date) : ""}</td>
                    <td className={td}>
                      {i === 0 && (
                        <>
                          <Link href={`${BOOKS}/journals/${j.id}`} className="font-medium text-brand-700 hover:underline">{j.journalNo}</Link>
                          <span className="ml-2 text-xs text-ink-muted">{sourceLabel(j.source)}{j.reference ? ` · ${j.reference}` : ""}</span>
                        </>
                      )}
                    </td>
                    <td className={cn(td, l.credit > 0 && "pl-8")}>{l.name}<span className="ml-2 text-xs text-ink-muted">{l.code}</span></td>
                    <td className={tdR}><Amount value={l.debit} /></td>
                    <td className={tdR}><Amount value={l.credit} /></td>
                  </tr>
                )))}
              </tbody>
            </BooksTable>
            <div className="flex items-center justify-between px-4 py-3 text-xs text-ink-muted">
              <span>{formatNumber(d.total)} entries · page {d.page} of {pages}</span>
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
