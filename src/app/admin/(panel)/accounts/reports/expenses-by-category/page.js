import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getExpensesByCategory } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { PermissionDenied } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { Amount, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { PeriodForm, REPORTS, ReportTitle } from "@/components/admin/finance/books/report-parts";
import { PURCHASES } from "@/components/admin/finance/purchases/purchase-parts";

export const metadata = { title: "Expenses by Category" };

export default async function ExpensesByCategoryPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Expenses by Category" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const result = await getExpensesByCategory(sp, user);
  const d = result.ok ? result.data : null;
  const sum = (k) => (d?.rows ?? []).reduce((a, r) => a + r[k], 0);

  return (
    <>
      <PageHeader title="Expenses by Category" description="Recorded expenses grouped by expense account. Bills are not included; see the P&L for the full cost." />
      <Card>
        <PeriodForm path={`${REPORTS}/expenses-by-category`} params={sp} />
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <ReportTitle title="Expenses by Category" from={d.from} to={d.to} />
            <BooksTable>
              <thead><tr><th className={th}>Category</th><th className={thR}>Count</th><th className={thR}>Amount (before tax)</th><th className={thR}>Amount with tax</th></tr></thead>
              <tbody>
                {d.rows.length === 0 && <tr><td colSpan={4} className={cn(td, "py-8 text-center text-ink-muted")}>No expenses in this period.</td></tr>}
                {d.rows.map((r) => (
                  <tr key={r.code}>
                    <td className={td}><Link href={`${PURCHASES}/expenses?accountCode=${r.code}&from=${d.from}&to=${d.to}`} className="text-brand-700 hover:underline">{r.code} · {r.name}</Link></td>
                    <td className={tdR}>{r.count}</td>
                    <td className={tdR}><Amount value={r.taxable} /></td>
                    <td className={tdR}><Amount value={r.total} /></td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td className={td}>Total</td><td className={tdR}>{sum("count")}</td>
                  <td className={tdR}><Amount value={sum("taxable")} /></td><td className={tdR}><Amount value={sum("total")} /></td>
                </tr>
              </tbody>
            </BooksTable>
          </>
        )}
      </Card>
    </>
  );
}
