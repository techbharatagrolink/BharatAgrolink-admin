import { checkPermission } from "@/lib/auth/session";
import { getProfitAndLoss } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION, BooksTable, th, thR } from "@/components/admin/finance/books/books-parts";
import { HeadRows, PeriodForm, REPORTS, ReportTitle, TotalRow } from "@/components/admin/finance/books/report-parts";

export const metadata = { title: "Profit and Loss" };

export default async function ProfitAndLossPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Profit and Loss" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getProfitAndLoss(params, user);
  const d = result.ok ? result.data : null;

  return (
    <>
      <PageHeader title="Profit and Loss" description="Income minus expenses for the period, from the posted entries (amounts without GST)." />
      <Card>
        <PeriodForm path={`${REPORTS}/profit-and-loss`} params={params} />
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <ReportTitle title="Profit and Loss" from={d.from} to={d.to} />
            <BooksTable>
              <thead><tr><th className={th}>Account</th><th className={thR}>Total (₹)</th></tr></thead>
              <tbody>
                <HeadRows head={d.income} title="Operating Income" from={d.from} to={d.to} />
                <HeadRows head={d.costOfSales} title="Cost of Goods Sold" from={d.from} to={d.to} />
                <TotalRow label="Gross Profit" value={d.grossProfit} />
                <HeadRows head={d.operatingExpenses} title="Operating Expense" from={d.from} to={d.to} />
                <TotalRow label="Operating Profit" value={d.operatingProfit} />
                <HeadRows head={d.otherExpenses} title="Non Operating Expense" from={d.from} to={d.to} />
                <TotalRow label="Net Profit / Loss" value={d.netProfit} />
              </tbody>
            </BooksTable>
          </>
        )}
      </Card>
    </>
  );
}
