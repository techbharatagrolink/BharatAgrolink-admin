import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getCashFlow } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PermissionDenied } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { Amount, BOOKS, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { PeriodForm, REPORTS, ReportTitle, TotalRow } from "@/components/admin/finance/books/report-parts";

export const metadata = { title: "Cash Flow Statement" };

function Section({ title, part, from, to }) {
  return (
    <>
      <tr className="bg-surface/60"><td className={cn(td, "font-semibold")} colSpan={2}>{title}</td></tr>
      {part.lines.map((l) => (
        <tr key={l.id}>
          <td className={cn(td, "pl-6")}>
            <Link href={`${BOOKS}/general-ledger?accountId=${l.id}&from=${from}&to=${to}`} className="hover:text-[#408dfb] hover:underline">{l.name}</Link>
            <span className="ml-2 text-xs text-ink-muted">{l.code}</span>
          </td>
          <td className={tdR}><Amount value={l.amount} /></td>
        </tr>
      ))}
      <TotalRow label={`Net cash from ${title.toLowerCase()}`} value={part.total} strong={false} />
    </>
  );
}

export default async function CashFlowPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Cash Flow Statement" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getCashFlow(params, user);
  const d = result.ok ? result.data : null;

  return (
    <>
      <PageHeader title="Cash Flow Statement" description="Where cash and bank money came from and went to (indirect method: net profit adjusted for changes in other balances)." />
      <Card>
        <PeriodForm path={`${REPORTS}/cash-flow`} params={params} />
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <ReportTitle title="Cash Flow Statement" from={d.from} to={d.to} />
            <div className="px-4 pb-2 text-right">
              <Badge tone={d.balanced ? "success" : "danger"}>{d.balanced ? "Ties to the cash & bank balances" : "Does NOT tie to cash & bank"}</Badge>
            </div>
            <BooksTable>
              <thead><tr><th className={th}>Account</th><th className={thR}>Total (₹)</th></tr></thead>
              <tbody>
                <TotalRow label="Beginning Cash Balance" value={d.openingCash} />
                <tr className="bg-surface/60"><td className={cn(td, "font-semibold")} colSpan={2}>Cash Flow from Operating Activities</td></tr>
                <tr><td className={cn(td, "pl-6")}>Net Income</td><td className={tdR}><Amount value={d.netProfit} /></td></tr>
                {d.operating.lines.map((l) => (
                  <tr key={l.id}><td className={cn(td, "pl-6")}>{l.name}<span className="ml-2 text-xs text-ink-muted">{l.code}</span></td><td className={tdR}><Amount value={l.amount} /></td></tr>
                ))}
                <TotalRow label="Net cash provided by Operating Activities" value={d.operating.total} strong={false} />
                <Section title="Investing Activities" part={d.investing} from={d.from} to={d.to} />
                <Section title="Financing Activities" part={d.financing} from={d.from} to={d.to} />
                <TotalRow label="Net Change in cash" value={d.netChange} />
                <TotalRow label="Ending Cash Balance" value={d.closingCash} />
              </tbody>
            </BooksTable>
            {d.openingCash === 0 && d.closingCash === 0 && (
              <div className="p-4"><Notice tone="info">No cash or bank entries yet: bank statements come in with the Banking module, so everything still sits in receivables and wallets.</Notice></div>
            )}
          </>
        )}
      </Card>
    </>
  );
}
