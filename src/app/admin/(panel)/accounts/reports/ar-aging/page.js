import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getArAging } from "@/lib/services/admin/finance-sales";
import { Notice, PageHeader, StatCard, StatGrid } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { Amount, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { ReportTitle } from "@/components/admin/finance/books/report-parts";
import { rupee } from "@/components/admin/finance/purchases/purchase-parts";
import { SALES } from "@/components/admin/finance/sales/sales-parts";

export const metadata = { title: "AR Aging Summary" };

const BUCKETS = ["current", "1-15", "16-30", "31-45", ">45"];
const LABEL = { current: "Current", "1-15": "1-15 Days", "16-30": "16-30 Days", "31-45": "31-45 Days", ">45": "> 45 Days" };

export default async function ArAgingPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="AR Aging Summary" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const result = await getArAging(sp, user);
  const d = result.ok ? result.data : null;

  return (
    <>
      <PageHeader title="AR Aging Summary"
        description="Unpaid sales invoices by days past due. Service charge invoices are recovered from the seller's next payout; ad invoices wait for the advertiser's payment." />
      <Card>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <label className="text-xs text-ink-muted">As of<Input type="date" name="asOf" defaultValue={sp.asOf ?? ""} className="mt-1 w-40" /></label>
          <Button type="submit" size="sm">Run Report</Button>
        </form>
        {!d ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <ReportTitle title="AR Aging Summary" asOf={d.asOf} />
            <div className="px-4 pb-4">
              <StatGrid>
                <StatCard label="Total receivable" value={rupee(d.totals.total ?? 0)} />
                <StatCard label="Not yet due" value={rupee(d.totals.current ?? 0)} />
                <StatCard label="Overdue" value={rupee((d.totals.total ?? 0) - (d.totals.current ?? 0))} tone="warning" />
              </StatGrid>
            </div>
            <BooksTable>
              <thead>
                <tr><th className={th}>Customer</th><th className={th}>Recovered by</th>{BUCKETS.map((b) => <th key={b} className={thR}>{LABEL[b]}</th>)}<th className={thR}>Total</th></tr>
              </thead>
              <tbody>
                {d.rows.length === 0 && <tr><td colSpan={8} className={cn(td, "py-8 text-center text-ink-muted")}>Nothing receivable.</td></tr>}
                {d.rows.map((r) => (
                  <tr key={`${r.customerId}-${r.customer}`}>
                    <td className={td}>{r.customerId ? <Link href={`${SALES}/invoices?customerId=${r.customerId}&status=open`} className="text-brand-700 hover:underline">{r.customer}</Link> : r.customer}</td>
                    <td className={td}>{r.settledBy === "payout" ? "Next payout" : "Customer payment"}</td>
                    {BUCKETS.map((b) => <td key={b} className={tdR}><Amount value={r[b]} /></td>)}
                    <td className={cn(tdR, "font-medium")}><Amount value={r.total} /></td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td className={td} colSpan={2}>Total</td>
                  {BUCKETS.map((b) => <td key={b} className={tdR}><Amount value={d.totals[b] ?? 0} /></td>)}
                  <td className={tdR}><Amount value={d.totals.total ?? 0} /></td>
                </tr>
              </tbody>
            </BooksTable>
          </>
        )}
      </Card>
    </>
  );
}
