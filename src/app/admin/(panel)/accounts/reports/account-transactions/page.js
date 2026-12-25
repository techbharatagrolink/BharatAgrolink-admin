import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getAccountTransactions } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/form";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS, BOOKS_PERMISSION, BooksTable, CLASS_LABEL, sourceLabel, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { PeriodForm, REPORTS, ReportTitle } from "@/components/admin/finance/books/report-parts";

export const metadata = { title: "Account Transactions" };

export default async function AccountTransactionsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Account Transactions" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getAccountTransactions(params, user);
  const d = result.ok ? result.data : null;
  const pages = d ? Math.max(1, Math.ceil(d.total / d.limit)) : 1;
  const link = (page) => {
    const q = new URLSearchParams();
    for (const k of ["from", "to", "accountClass", "accountId", "q"]) if (params[k]) q.set(k, params[k]);
    if (page > 1) q.set("page", String(page));
    return `${REPORTS}/account-transactions?${q}`;
  };

  return (
    <>
      <PageHeader title="Account Transactions" description="Posted lines of every account in the period. Pick an account type to narrow it (e.g. all expenses)." />
      <Card>
        <PeriodForm searchable path={`${REPORTS}/account-transactions`} params={params} extra={{ accountClass: params.accountClass ?? "", accountId: params.accountId ?? "" }}>
          <label className="text-xs text-ink-muted">Account type
            <Select name="accountClass" defaultValue={params.accountClass ?? ""} className="mt-1 w-40">
              <option value="">All</option>
              {Object.entries(CLASS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </label>
        </PeriodForm>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : d.rows.length === 0 ? (
          <EmptyState title="No transactions" description="Nothing was posted for this selection." />
        ) : (
          <>
            <ReportTitle title="Account Transactions" from={d.from} to={d.to} />
            <BooksTable>
              <thead>
                <tr><th className={th}>Date</th><th className={th}>Account</th><th className={th}>Transaction details</th><th className={th}>Entry</th><th className={thR}>Debit (₹)</th><th className={thR}>Credit (₹)</th></tr>
              </thead>
              <tbody>
                {d.rows.map((r, i) => (
                  <tr key={`${r.journalId}-${i}`}>
                    <td className={cn(td, "whitespace-nowrap text-ink-muted")}>{formatDate(r.date)}</td>
                    <td className={td}>
                      <Link href={`${BOOKS}/general-ledger?accountId=${r.accountId}&from=${d.from}&to=${d.to}`} className="hover:text-[#408dfb] hover:underline">{r.name}</Link>
                      <span className="ml-2 text-xs text-ink-muted">{r.code}</span>
                    </td>
                    <td className={cn(td, "text-ink-soft")}>{r.description ?? "—"}</td>
                    <td className={td}>
                      <Link href={`${BOOKS}/journals/${r.journalId}`} className="text-[#408dfb] hover:underline">{r.journalNo}</Link>
                      <span className="block text-xs text-ink-muted">{sourceLabel(r.source)}</span>
                    </td>
                    <td className={tdR}><Amount value={r.debit} /></td>
                    <td className={tdR}><Amount value={r.credit} /></td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td className={td} colSpan={4}>Total (all pages)</td>
                  <td className={tdR}><Amount value={d.totalDebit} /></td>
                  <td className={tdR}><Amount value={d.totalCredit} /></td>
                </tr>
              </tbody>
            </BooksTable>
            <div className="flex items-center justify-between px-4 py-3 text-xs text-ink-muted">
              <span>{formatNumber(d.total)} lines · page {d.page} of {pages}</span>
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
