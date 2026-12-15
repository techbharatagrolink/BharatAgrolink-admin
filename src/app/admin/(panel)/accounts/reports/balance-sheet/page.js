import { checkPermission } from "@/lib/auth/session";
import { getBalanceSheet } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION, BooksTable, th, thR } from "@/components/admin/finance/books/books-parts";
import { HeadRows, ReportTitle, TotalRow } from "@/components/admin/finance/books/report-parts";

export const metadata = { title: "Balance Sheet" };

export default async function BalanceSheetPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Balance Sheet" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getBalanceSheet(params, user);
  const d = result.ok ? result.data : null;

  return (
    <>
      <PageHeader title="Balance Sheet" description="What the business owns and owes on a date. This year's profit is shown under equity until the year is closed." />
      <Card>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <label className="text-xs text-ink-muted">As of<Input type="date" name="asOf" defaultValue={params.asOf ?? ""} className="mt-1 w-40" /></label>
          <Button type="submit" size="sm">Run Report</Button>
          {d && <span className="ml-auto"><Badge tone={d.balanced ? "success" : "danger"}>{d.balanced ? "Balanced" : "NOT balanced"}</Badge></span>}
        </form>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <ReportTitle title="Balance Sheet" asOf={d.asOf} />
            <BooksTable>
              <thead><tr><th className={th}>Account</th><th className={thR}>Total (₹)</th></tr></thead>
              <tbody>
                <HeadRows head={d.assets} title="Assets" to={d.asOf} />
                <HeadRows head={d.liabilities} title="Liabilities" to={d.asOf} />
                <HeadRows head={d.equity} title="Equities" to={d.asOf} />
                <TotalRow label="Total Liabilities & Equities" value={d.totalLiabilitiesAndEquity} />
              </tbody>
            </BooksTable>
          </>
        )}
      </Card>
    </>
  );
}
