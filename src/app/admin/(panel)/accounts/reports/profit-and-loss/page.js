import { checkPermission } from "@/lib/auth/session";
import { getProfitAndLoss } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION, BooksTable, th, thR } from "@/components/admin/finance/books/books-parts";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { HeadRows, HorizontalProfitAndLoss, PeriodForm, REPORTS, ReportTitle, TotalRow } from "@/components/admin/finance/books/report-parts";

export const metadata = { title: "Profit and Loss" };

export default async function ProfitAndLossPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Profit and Loss" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getProfitAndLoss(params, user);
  const d = result.ok ? result.data : null;
  const view = params.view === "vertical" ? "vertical" : "horizontal";
  const path = `${REPORTS}/profit-and-loss`;
  const viewHref = (v) => `${path}?${new URLSearchParams(Object.entries({ from: params.from, to: params.to, view: v === "horizontal" ? "" : v }).filter(([, x]) => x))}`;

  return (
    <>
      <PageHeader title="Profit and Loss" description="Income minus expenses for the period, from the posted entries (amounts without GST)." />
      <Card>
        <PeriodForm path={path} params={params} extra={{ view: view === "vertical" ? "vertical" : "" }}>
          {view === "vertical" && <input type="hidden" name="view" value="vertical" />}
        </PeriodForm>
        <div className="flex justify-end gap-1 px-4 pt-3 text-xs">
          {[["horizontal", "Horizontal"], ["vertical", "Vertical"]].map(([v, label]) => (
            <Link key={v} href={viewHref(v)} className={cn("rounded-md border border-line px-2.5 py-1 text-ink-soft hover:border-brand-500",
              view === v && "border-brand-500 bg-brand-50 text-brand-700")}>{label}</Link>
          ))}
        </div>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <ReportTitle title={view === "horizontal" ? "Horizontal Profit and Loss" : "Profit and Loss"} from={d.from} to={d.to} />
            <p className="-mt-2 mb-4 text-center text-xs text-ink-muted">Basis : Accrual</p>
            {view === "horizontal" ? <HorizontalProfitAndLoss data={d} from={d.from} to={d.to} /> : (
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
            )}
          </>
        )}
      </Card>
    </>
  );
}
