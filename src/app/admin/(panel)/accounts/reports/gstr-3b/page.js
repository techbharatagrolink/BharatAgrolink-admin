import { checkPermission } from "@/lib/auth/session";
import { getGstr3b, lastMonthIst, monthParam } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { Amount, BOOKS_PERMISSION, BooksTable, sourceLabel, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { ReportTitle } from "@/components/admin/finance/books/report-parts";

export const metadata = { title: "GSTR-3B" };

const Heads = ({ taxable }) => (<>{taxable && <th className={thR}>Taxable value</th>}<th className={thR}>IGST</th><th className={thR}>CGST</th><th className={thR}>SGST</th></>);
const Vals = ({ r, taxable }) => (<>{taxable && <td className={tdR}><Amount value={r?.taxable} /></td>}<td className={tdR}><Amount value={r?.igst} /></td><td className={tdR}><Amount value={r?.cgst} /></td><td className={tdR}><Amount value={r?.sgst} /></td></>);

export default async function Gstr3bPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="GSTR-3B" /><PermissionDenied module="Books" /></>);
  const sp = await searchParams;
  const month = monthParam(sp.month) ?? lastMonthIst();
  const result = await getGstr3b({ month }, user);
  const d = result.ok ? result.data : null;
  const s = d?.t61.setOff;

  return (
    <>
      <PageHeader title="GSTR-3B" description="Summary return of the month in the portal's tables: outward tax (3.1), inter-state B2C (3.2), ITC (4) and payment of tax (6.1) after set-off." />
      <Card>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <label className="text-xs text-ink-muted">Return month<Input type="month" name="month" defaultValue={month} className="mt-1" /></label>
          <Button type="submit" size="sm">Run Report</Button>
        </form>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : <ReportTitle title={`GSTR-3B · GSTIN ${d.gstin}`} from={d.from} to={d.to} basis="" />}
      </Card>

      {d && (
        <div className="mt-4 space-y-4">
          <Card>
            <CardHeader title="3.1 · Outward and reverse-charge inward supplies" />
            <BooksTable>
              <thead><tr><th className={th}>Nature of supplies</th><Heads taxable /></tr></thead>
              <tbody>
                <tr><td className={td}>(a) Outward taxable supplies (other than zero rated, nil rated and exempted)</td><Vals r={d.t31.a} taxable /></tr>
                <tr><td className={td}>(b) Outward taxable supplies (zero rated)</td><Vals r={null} taxable /></tr>
                <tr><td className={td}>(c) Other outward supplies (nil rated, exempted)</td><Vals r={null} taxable /></tr>
                <tr><td className={td}>(d) Inward supplies (liable to reverse charge)</td><Vals r={d.t31.d} taxable /></tr>
                <tr><td className={td}>(e) Non-GST outward supplies</td><Vals r={null} taxable /></tr>
              </tbody>
            </BooksTable>
          </Card>

          <Card>
            <CardHeader title="3.2 · Inter-state supplies to unregistered persons" />
            <BooksTable>
              <thead><tr><th className={th}>Place of supply</th><th className={thR}>Taxable value</th><th className={thR}>IGST</th></tr></thead>
              <tbody>
                {d.t32.length === 0 && <tr><td colSpan={3} className={`${td} py-4 text-center text-ink-muted`}>None this month.</td></tr>}
                {d.t32.map((r) => (<tr key={r.pos}><td className={td}>{r.pos}</td><td className={tdR}><Amount value={r.taxable} /></td><td className={tdR}><Amount value={r.igst} /></td></tr>))}
              </tbody>
            </BooksTable>
          </Card>

          <Card>
            <CardHeader title="4 · Eligible ITC" description="From the input GST accounts of the books. Claim only what shows in GSTR-2B; check with GSTR-2B Reconciliation." />
            <BooksTable>
              <thead><tr><th className={th}>Details</th><Heads /></tr></thead>
              <tbody>
                <tr><td className={td}>(A)(3) Inward supplies liable to reverse charge</td><Vals r={d.t4.a3} /></tr>
                <tr><td className={td}>(A)(5) All other ITC</td><Vals r={d.t4.a5} /></tr>
                <tr><td className={td}>(B) ITC reversed</td><Vals r={null} /></tr>
                <tr className="font-semibold"><td className={td}>(C) Net ITC available</td><Vals r={d.t4.net} /></tr>
                {d.t4.bySource.map((r) => (<tr key={r.source} className="text-xs text-ink-muted"><td className={`${td} pl-8`}>of which {sourceLabel(r.source)}</td><Vals r={r} /></tr>))}
              </tbody>
            </BooksTable>
          </Card>

          <Card>
            <CardHeader title="6.1 · Payment of tax" description="Set-off in the portal's order: IGST credit on IGST, then CGST, then SGST; CGST credit on CGST then IGST; SGST credit on SGST then IGST." />
            <BooksTable>
              <thead><tr><th className={th}>Tax</th><th className={thR}>Tax payable</th><th className={thR}>Paid by IGST credit</th><th className={thR}>Paid by CGST credit</th><th className={thR}>Paid by SGST credit</th><th className={thR}>Paid in cash</th></tr></thead>
              <tbody>
                {["igst", "cgst", "sgst"].map((h) => (
                  <tr key={h}>
                    <td className={td}>{h.toUpperCase()}</td>
                    <td className={tdR}><Amount value={d.t31.a[h]} /></td>
                    <td className={tdR}><Amount value={s.used.igst[h]} /></td>
                    <td className={tdR}><Amount value={s.used.cgst[h]} /></td>
                    <td className={tdR}><Amount value={s.used.sgst[h]} /></td>
                    <td className={`${tdR} font-semibold`}><Amount value={s.cash[h]} /></td>
                  </tr>
                ))}
                <tr>
                  <td className={td}>Reverse charge (cash only)</td>
                  <td className={tdR}><Amount value={d.t61.reverseChargeCash.igst + d.t61.reverseChargeCash.cgst + d.t61.reverseChargeCash.sgst} /></td>
                  <td className={td} colSpan={3}></td>
                  <td className={`${tdR} font-semibold`}><Amount value={d.t61.reverseChargeCash.igst + d.t61.reverseChargeCash.cgst + d.t61.reverseChargeCash.sgst} /></td>
                </tr>
              </tbody>
            </BooksTable>
            <p className="px-4 py-3 text-sm">
              Credit carried forward: IGST <Amount value={s.carry.igst} /> · CGST <Amount value={s.carry.cgst} /> · SGST <Amount value={s.carry.sgst} />
            </p>
          </Card>
        </div>
      )}
    </>
  );
}
