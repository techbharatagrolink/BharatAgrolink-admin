import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getApAging } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader, StatCard, StatGrid } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { Amount, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { ReportTitle } from "@/components/admin/finance/books/report-parts";
import { PURCHASES, rupee } from "@/components/admin/finance/purchases/purchase-parts";

export const metadata = { title: "AP Aging Summary" };

const LABEL = { current: "Current", "1-15": "1-15 Days", "16-30": "16-30 Days", "31-45": "31-45 Days", ">45": "> 45 Days" };

export default async function ApAgingPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="AP Aging Summary" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const result = await getApAging(sp, user);
  const d = result.ok ? result.data : null;

  return (
    <>
      <PageHeader title="AP Aging Summary" description="Unpaid vendor bills by how many days past their due date they are." />
      <Card>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <label className="text-xs text-ink-muted">As of<Input type="date" name="asOf" defaultValue={sp.asOf ?? ""} className="mt-1 w-40" /></label>
          <Button type="submit" size="sm">Run Report</Button>
        </form>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <ReportTitle title="AP Aging Summary" asOf={d.asOf} />
            <div className="px-4 pb-4">
              <StatGrid>
                <StatCard label="Total payables" value={rupee(d.totals.total)} />
                <StatCard label="Not yet due" value={rupee(d.totals.current)} />
                <StatCard label="Overdue" value={rupee(d.totals.total - d.totals.current)} tone="warning" />
              </StatGrid>
            </div>
            <BooksTable>
              <thead>
                <tr>
                  <th className={th}>Vendor</th>
                  {d.buckets.map((b) => <th key={b} className={thR}>{LABEL[b] ?? b}</th>)}
                  <th className={thR}>Total</th>
                </tr>
              </thead>
              <tbody>
                {d.vendors.length === 0 && <tr><td colSpan={d.buckets.length + 2} className={cn(td, "py-8 text-center text-ink-muted")}>No unpaid bills.</td></tr>}
                {d.vendors.map((v) => (
                  <tr key={v.vendorId}>
                    <td className={td}><Link href={`${PURCHASES}/bills?status=unpaid&vendorId=${v.vendorId}`} className="text-[#408dfb] hover:underline">{v.vendorName}</Link></td>
                    {d.buckets.map((b) => <td key={b} className={tdR}><Amount value={v[b]} /></td>)}
                    <td className={cn(tdR, "font-medium")}><Amount value={v.total} /></td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td className={td}>Total</td>
                  {d.buckets.map((b) => <td key={b} className={tdR}><Amount value={d.totals[b]} /></td>)}
                  <td className={tdR}><Amount value={d.totals.total} /></td>
                </tr>
              </tbody>
            </BooksTable>
          </>
        )}
      </Card>
    </>
  );
}
