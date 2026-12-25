import { checkPermission } from "@/lib/auth/session";
import { getGstr1, lastMonthIst, monthParam } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader, StatCard, StatGrid } from "@/components/ui/page";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { Amount, BOOKS_PERMISSION, BooksTable, money, sourceLabel, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { ReportTitle } from "@/components/admin/finance/books/report-parts";
import { DownloadJson } from "@/components/admin/finance/books/gst-parts";

export const metadata = { title: "GSTR-1" };

const Tax = ({ r }) => (<><td className={tdR}><Amount value={r.taxable} /></td><td className={tdR}><Amount value={r.igst} /></td><td className={tdR}><Amount value={r.cgst} /></td><td className={tdR}><Amount value={r.sgst} /></td></>);
const TaxHead = () => (<><th className={thR}>Taxable</th><th className={thR}>IGST</th><th className={thR}>CGST</th><th className={thR}>SGST</th></>);
const Empty = ({ cols }) => <tr><td colSpan={cols} className={`${td} py-4 text-center text-ink-muted`}>None in this period.</td></tr>;
const SPANS = [["month", "Monthly"], ["quarter", "Quarterly (QRMP)"], ["year", "Financial year (view only)"]];

export default async function Gstr1Page({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="GSTR-1" /><PermissionDenied module="Books" /></>);
  const sp = await searchParams;
  const month = monthParam(sp.month) ?? lastMonthIst();
  const span = ["quarter", "year"].includes(sp.span) ? sp.span : "month";
  const result = await getGstr1({ month, span }, user);
  const d = result.ok ? result.data : null;

  return (
    <>
      <PageHeader
        title="GSTR-1"
        description="Outward supplies of the month, quarter or year in the portal's tables (B2B, B2C Large, B2CS, credit notes, HSN, documents). The JSON is checked against the portal's rules before you download it."
        actions={d?.filable && <DownloadJson data={d.json} fileName={`GSTR1_${d.gstin}_${d.json?.fp ?? month.replace("-", "")}${span === "quarter" ? "_Q" : ""}.json`} />}
      />
      <Card>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <label className="text-xs text-ink-muted">Filing<select name="span" defaultValue={span} className="mt-1 block h-9 rounded-md border border-line bg-white px-2 text-sm text-ink">{SPANS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="text-xs text-ink-muted">{span === "month" ? "Return month" : span === "quarter" ? "Any month of the quarter" : "Any month of the year"}<Input type="month" name="month" defaultValue={month} className="mt-1" /></label>
          <Button type="submit" size="sm">Run Report</Button>
        </form>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <ReportTitle title={`GSTR-1 · GSTIN ${d.gstin}`} from={d.from} to={d.to} basis="" />
            <div className="px-4 pb-4">
              <StatGrid>
                <StatCard label="B2B invoices (4A)" value={`${d.totals.b2b.count} · ₹${money(d.totals.b2b.taxable)}`} hint={`Tax ₹${money(d.totals.b2b.igst + d.totals.b2b.cgst + d.totals.b2b.sgst)}`} />
                <StatCard label="B2C small (7)" value={`₹${money(d.totals.b2cs.taxable)}`} hint={`Tax ₹${money(d.totals.b2cs.igst + d.totals.b2cs.cgst + d.totals.b2cs.sgst)}`} />
                <StatCard label="Credit notes (9B)" value={`${d.totals.cdnr.count} · ₹${money(d.totals.cdnr.taxable)}`} />
                <StatCard label="Total tax on outward supplies" value={`₹${money(d.totals.all.igst + d.totals.all.cgst + d.totals.all.sgst)}`} hint={`Taxable ₹${money(d.totals.all.taxable)}`} />
              </StatGrid>
            </div>
          </>
        )}
      </Card>

      {d && (
        <div className="mt-4 space-y-4">
          <Card>
            <CardHeader title="Portal check of the JSON" />
            <div className="space-y-2 px-4 py-3">
              {d.checks.length === 0
                ? <Notice tone="success">The JSON passes the GST portal&apos;s format rules (GSTIN, dates, invoice numbers, rates, place of supply, values, HSN, documents).</Notice>
                : (
                  <>
                    <Notice tone="warning">{d.checks.length} problem(s) the portal would reject. Fix the documents (or edit the numbers on the portal) before filing.</Notice>
                    <ul className="max-h-64 list-disc space-y-1 overflow-auto pl-5 font-mono text-xs text-ink-muted">
                      {d.checks.map((c, i) => <li key={i}>{c}</li>)}
                    </ul>
                  </>
                )}
              {d.warnings.map((w) => <Notice key={w} tone="warning">{w}</Notice>)}
            </div>
          </Card>

          <Card>
            <CardHeader title="4A · B2B invoices (registered buyers)" />
            <BooksTable>
              <thead><tr><th className={th}>GSTIN</th><th className={th}>Buyer</th><th className={th}>Invoice#</th><th className={th}>Date</th><th className={th}>POS</th><th className={thR}>Rate</th><th className={thR}>Invoice value</th><TaxHead /></tr></thead>
              <tbody>
                {d.b2b.length === 0 && <Empty cols={11} />}
                {d.b2b.map((r) => (
                  <tr key={r.docNo}><td className={td}>{r.gstin}</td><td className={td}>{r.name}</td><td className={td}>{r.docNo}</td><td className={td}>{formatDate(r.date)}</td><td className={td}>{r.pos}</td><td className={tdR}>{r.rate}%</td><td className={tdR}><Amount value={r.value} /></td><Tax r={r} /></tr>
                ))}
              </tbody>
            </BooksTable>
          </Card>

          {(d.b2cl.length > 0 || d.cdnur.length > 0) && (
            <Card>
              <CardHeader title="5 · B2C Large and 9B · credit notes (unregistered, inter-state, above ₹1 lakh)" />
              <BooksTable>
                <thead><tr><th className={th}>Type</th><th className={th}>Buyer</th><th className={th}>Doc#</th><th className={th}>Date</th><th className={th}>POS</th><th className={thR}>Rate</th><th className={thR}>Value</th><TaxHead /></tr></thead>
                <tbody>
                  {[...d.b2cl.map((r) => ({ ...r, kind: "Invoice" })), ...d.cdnur.map((r) => ({ ...r, kind: "Credit note" }))].map((r) => (
                    <tr key={r.docNo}><td className={td}>{r.kind}</td><td className={td}>{r.name}</td><td className={td}>{r.docNo}</td><td className={td}>{formatDate(r.date)}</td><td className={td}>{r.pos}</td><td className={tdR}>{r.rate}%</td><td className={tdR}><Amount value={r.value} /></td><Tax r={r} /></tr>
                  ))}
                </tbody>
              </BooksTable>
            </Card>
          )}

          <Card>
            <CardHeader title="7 · B2C (others): by place of supply and rate" />
            <BooksTable>
              <thead><tr><th className={th}>Place of supply</th><th className={th}>Type</th><th className={thR}>Rate</th><TaxHead /></tr></thead>
              <tbody>
                {d.b2cs.length === 0 && <Empty cols={7} />}
                {d.b2cs.map((r) => (<tr key={`${r.pos}-${r.rate}-${r.supplyType}`}><td className={td}>{r.pos}</td><td className={td}>{r.supplyType === "INTRA" ? "Intra-state" : "Inter-state"}</td><td className={tdR}>{r.rate}%</td><Tax r={r} /></tr>))}
              </tbody>
            </BooksTable>
          </Card>

          <Card>
            <CardHeader title="9B · Credit notes (registered)" />
            <BooksTable>
              <thead><tr><th className={th}>GSTIN</th><th className={th}>Buyer</th><th className={th}>Note#</th><th className={th}>Date</th><th className={th}>Against</th><th className={thR}>Rate</th><TaxHead /></tr></thead>
              <tbody>
                {d.cdnr.length === 0 && <Empty cols={10} />}
                {d.cdnr.map((r) => (<tr key={r.docNo}><td className={td}>{r.gstin}</td><td className={td}>{r.name}</td><td className={td}>{r.docNo}</td><td className={td}>{formatDate(r.date)}</td><td className={td}>{r.refDocNo ?? "—"}</td><td className={tdR}>{r.rate}%</td><Tax r={r} /></tr>))}
              </tbody>
            </BooksTable>
          </Card>

          {["b2b", "b2c"].map((part) => (
            <Card key={part}>
              <CardHeader title={`12 · HSN / SAC summary (${part === "b2b" ? "B2B" : "B2C"})`} />
              <BooksTable>
                <thead><tr><th className={th}>HSN / SAC</th><th className={thR}>Rate</th><th className={thR}>Count</th><TaxHead /></tr></thead>
                <tbody>
                  {d.hsn[part].length === 0 && <Empty cols={7} />}
                  {d.hsn[part].map((r) => (<tr key={`${r.hsn}-${r.rate}`}><td className={td}>{r.hsn || "—"}</td><td className={tdR}>{r.rate}%</td><td className={tdR}>{r.qty}</td><Tax r={r} /></tr>))}
                </tbody>
              </BooksTable>
            </Card>
          ))}

          <Card>
            <CardHeader title="13 · Documents issued" />
            <BooksTable>
              <thead><tr><th className={th}>Nature</th><th className={th}>From</th><th className={th}>To</th><th className={thR}>Total</th><th className={thR}>Cancelled</th><th className={thR}>Net issued</th></tr></thead>
              <tbody>
                {d.docs.length === 0 && <Empty cols={6} />}
                {d.docs.map((r) => (<tr key={`${r.kind}-${r.from}`}><td className={td}>{r.nature}</td><td className={td}>{r.from}</td><td className={td}>{r.to}</td><td className={tdR}>{r.total}</td><td className={tdR}>{r.cancelled}</td><td className={tdR}>{r.net}</td></tr>))}
              </tbody>
            </BooksTable>
          </Card>

          <Card>
            <CardHeader title="Check: output GST in the books in this period, by source" />
            <BooksTable>
              <thead><tr><th className={th}>Source</th><th className={thR}>IGST</th><th className={thR}>CGST</th><th className={thR}>SGST</th></tr></thead>
              <tbody>
                {d.books.output.map((r) => (<tr key={r.source}><td className={td}>{sourceLabel(r.source)}</td><td className={tdR}><Amount value={r.igst} /></td><td className={tdR}><Amount value={r.cgst} /></td><td className={tdR}><Amount value={r.sgst} /></td></tr>))}
                <tr className="font-semibold"><td className={td}>Total in books</td><td className={tdR}><Amount value={d.books.outputTotal.igst} /></td><td className={tdR}><Amount value={d.books.outputTotal.cgst} /></td><td className={tdR}><Amount value={d.books.outputTotal.sgst} /></td></tr>
                <tr className="font-semibold"><td className={td}>Total in GSTR-1</td><td className={tdR}><Amount value={d.totals.all.igst} /></td><td className={tdR}><Amount value={d.totals.all.cgst} /></td><td className={tdR}><Amount value={d.totals.all.sgst} /></td></tr>
              </tbody>
            </BooksTable>
            <p className="px-4 py-3 text-xs text-ink-muted">If the two totals differ, some output GST in the books has no invoice in this period (or the invoice is dated outside it). Check before filing.</p>
          </Card>
        </div>
      )}
    </>
  );
}
