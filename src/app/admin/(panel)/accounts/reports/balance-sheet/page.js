import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import { getBalanceSheet } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION, BooksTable, th, thR } from "@/components/admin/finance/books/books-parts";
import { HeadRows, HorizontalBalanceSheet, REPORTS, ReportTitle, TotalRow } from "@/components/admin/finance/books/report-parts";

export const metadata = { title: "Balance Sheet" };

export default async function BalanceSheetPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Balance Sheet" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getBalanceSheet(params, user);
  const d = result.ok ? result.data : null;
  const view = params.view === "horizontal" ? "horizontal" : "vertical";
  const viewHref = (v) => `${REPORTS}/balance-sheet?${new URLSearchParams(Object.entries({ asOf: params.asOf, view: v === "vertical" ? "" : v }).filter(([, x]) => x))}`;

  return (
    <>
      <PageHeader title="Balance Sheet" description="What the business owns and owes on a date. This year's profit is shown under equity until the year is closed." />
      <Card>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <label className="text-xs text-ink-muted">As of<Input type="date" name="asOf" defaultValue={params.asOf ?? ""} className="mt-1 w-40" /></label>
          {view === "horizontal" && <input type="hidden" name="view" value="horizontal" />}
          <Button type="submit" size="sm">Run Report</Button>
          {d && <span className="ml-auto"><Badge tone={d.balanced ? "success" : "danger"}>{d.balanced ? "Balanced" : "NOT balanced"}</Badge></span>}
        </form>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <div className="flex justify-end gap-1 px-4 pt-3 text-xs">
              {[["vertical", "Vertical"], ["horizontal", "Horizontal"]].map(([v, label]) => (
                <Link key={v} href={viewHref(v)} className={cn("rounded-md border border-line px-2.5 py-1 text-ink-soft hover:border-brand-500",
                  view === v && "border-brand-500 bg-brand-50 text-brand-700")}>{label}</Link>
              ))}
            </div>
            <ReportTitle title={view === "horizontal" ? "Horizontal Balance Sheet" : "Balance Sheet"} asOf={d.asOf} />
            {view === "horizontal" ? <HorizontalBalanceSheet data={d} /> : (
            <BooksTable>
              <thead><tr><th className={th}>Account</th><th className={thR}>Total (₹)</th></tr></thead>
              <tbody>
                <HeadRows head={d.assets} title="Assets" to={d.asOf} />
                <HeadRows head={d.liabilities} title="Liabilities" to={d.asOf} />
                <HeadRows head={d.equity} title="Equities" to={d.asOf} />
                <TotalRow label="Total Liabilities & Equities" value={d.totalLiabilitiesAndEquity} />
              </tbody>
            </BooksTable>
            )}
          </>
        )}
      </Card>
    </>
  );
}
