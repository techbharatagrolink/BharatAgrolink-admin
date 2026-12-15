import { checkPermission } from "@/lib/auth/session";
import { getGstSummary } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader, StatCard, StatGrid } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { PermissionDenied } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { Amount, BOOKS_PERMISSION, BooksTable, money, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { PeriodForm, REPORTS, ReportTitle } from "@/components/admin/finance/books/report-parts";

export const metadata = { title: "GST Summary" };

const MONTH = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
const monthLabel = (ym) => MONTH.format(new Date(`${ym}-01T00:00:00Z`));

export default async function GstSummaryPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="GST Summary" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getGstSummary(params, user);
  const d = result.ok ? result.data : null;

  return (
    <>
      <PageHeader title="GST Summary" description="Output GST we charged, input GST we paid, and TCS collected from sellers, month by month (from the GST accounts of the ledger)." />
      <Card>
        <PeriodForm path={`${REPORTS}/gst-summary`} params={params} />
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <ReportTitle title="GST Summary" from={d.from} to={d.to} />
            <div className="px-4 pb-4">
              <StatGrid>
                <StatCard label="Output GST (liability)" value={`₹${money(d.output.total)}`} />
                <StatCard label="Input GST (credit)" value={`₹${money(d.input.total)}`} />
                <StatCard label="Net GST payable" value={`₹${money(d.netPayable)}`} hint="Before set-off rules and GSTR-2B check" />
                <StatCard label="TCS collected (GSTR-8)" value={`₹${money(d.tcsCollected)}`} />
              </StatGrid>
            </div>
            <BooksTable>
              <thead>
                <tr>
                  <th className={th}>Month</th>
                  <th className={thR}>Output CGST</th><th className={thR}>Output SGST</th><th className={thR}>Output IGST</th>
                  <th className={thR}>Input CGST</th><th className={thR}>Input SGST</th><th className={thR}>Input IGST</th>
                  <th className={thR}>Net payable</th><th className={thR}>TCS</th>
                </tr>
              </thead>
              <tbody>
                {d.months.map((m) => (
                  <tr key={m.month}>
                    <td className={td}>{monthLabel(m.month)}</td>
                    <td className={tdR}><Amount value={m.output.cgst} /></td><td className={tdR}><Amount value={m.output.sgst} /></td><td className={tdR}><Amount value={m.output.igst} /></td>
                    <td className={tdR}><Amount value={m.input.cgst} /></td><td className={tdR}><Amount value={m.input.sgst} /></td><td className={tdR}><Amount value={m.input.igst} /></td>
                    <td className={cn(tdR, "font-medium")}><Amount value={m.netPayable} /></td>
                    <td className={tdR}><Amount value={m.tcsCollected} /></td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td className={td}>Total</td>
                  <td className={tdR}><Amount value={d.output.cgst} /></td><td className={tdR}><Amount value={d.output.sgst} /></td><td className={tdR}><Amount value={d.output.igst} /></td>
                  <td className={tdR}><Amount value={d.input.cgst} /></td><td className={tdR}><Amount value={d.input.sgst} /></td><td className={tdR}><Amount value={d.input.igst} /></td>
                  <td className={tdR}><Amount value={d.netPayable} /></td><td className={tdR}><Amount value={d.tcsCollected} /></td>
                </tr>
              </tbody>
            </BooksTable>
            <div className="p-4">
              <Notice tone="info">Input GST counts only once the supplier&apos;s invoice is in GSTR-2B. The set-off order (IGST credit first against IGST, then CGST, then SGST) is applied in the GSTR-3B step of GST Filing.</Notice>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
