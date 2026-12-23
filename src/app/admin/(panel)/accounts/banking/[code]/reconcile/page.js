import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getBankAccounts, getReconcile } from "@/lib/services/admin/finance-banking";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS, BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { ReconcileForm, UndoReconcileButton } from "@/components/admin/finance/banking/banking-tools";

export const metadata = { title: "Reconcile Account" };

/*
 * Zoho "Reconcile": pick the statement end date, check the statement closing balance against the books, explain every
 * line, then mark the period reconciled. A reconciled period is locked for the matcher (Undo opens it again).
 */

const rs = (v) => (v === null || v === undefined ? "—" : `₹${Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const lastMonthEnd = () => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0)).toISOString().slice(0, 10); };

export default async function ReconcilePage({ params, searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Reconcile Account" /><PermissionDenied module="Accounts" /></>);
  const { code } = await params;
  const sp = await searchParams;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(sp.to ?? "") ? sp.to : lastMonthEnd();
  const [result, accounts] = await Promise.all([getReconcile(code, to, user), getBankAccounts(user)]);
  const name = accounts.ok ? accounts.data.find((a) => a.code === code)?.name ?? code : code;
  const d = result.ok ? result.data : null;
  const balanced = d && d.difference === 0;
  const ready = d && d.open === 0 && to >= d.from;
  const card = "rounded-md border border-[#ebeaf2] bg-white px-4 py-3";

  return (
    <>
      <PageHeader title={`Reconcile ${name}`} description="Match the bank statement's closing balance with the books, then lock the period."
        actions={<Link href={`${BOOKS}/banking/${code}`} className="text-sm text-[#408dfb] hover:underline">← Back to the account</Link>} />
      <Card className="p-4">
        <form method="get" className="flex flex-wrap items-end gap-2">
          <label className="text-xs text-ink-muted">Statement end date<Input type="date" name="to" defaultValue={to} className="mt-1 w-44" /></label>
          <Button type="submit" size="sm">Check</Button>
        </form>
        {!d ? <Notice tone="warning" className="mt-4">{result.message}</Notice> : (
          <>
            <p className="mt-4 text-sm text-ink-soft">
              Period: <span className="font-medium text-ink">{formatDate(d.from)}</span> to <span className="font-medium text-ink">{formatDate(d.to)}</span>
              {d.reconciledUntil && <> · already reconciled up to {formatDate(d.reconciledUntil)}</>}
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className={card}><div className="text-xs text-ink-soft">Closing balance on the statement{d.statementDate ? ` (${formatDate(d.statementDate)})` : ""}</div><div className="mt-1 text-lg font-semibold">{rs(d.statementClosing)}</div></div>
              <div className={card}><div className="text-xs text-ink-soft">Closing balance in the books</div><div className="mt-1 text-lg font-semibold">{rs(d.booksClosing)}</div></div>
              <div className={cn(card, balanced ? "border-[#bfe5cc] bg-[#effaf3]" : "border-[#f5c6cc] bg-[#fdf1f2]")}><div className="text-xs text-ink-soft">Difference</div><div className={cn("mt-1 text-lg font-semibold", balanced ? "text-[#1f9d55]" : "text-[#d6475d]")}>{rs(d.difference)}</div></div>
              <div className={card}><div className="text-xs text-ink-soft">Statement lines in the period</div><div className="mt-1 text-lg font-semibold">{d.lines}</div>
                <div className="text-xs text-ink-soft">{d.matched} matched · {d.categorized} by rule · {d.excluded} excluded · <span className={d.open ? "font-semibold text-[#d6475d]" : ""}>{d.open} uncategorized</span></div></div>
            </div>
            {d.open > 0 && (
              <Notice tone="warning" className="mt-4">
                {d.open} line(s) in this period are still uncategorized. <Link href={`${BOOKS}/banking/${code}?tab=uncategorized`} className="font-semibold underline">Explain them first</Link>; a period with open lines cannot be reconciled.
              </Notice>
            )}
            <div className="mt-5 border-t border-line pt-4">
              <ReconcileForm accountCode={code} to={to} statementClosing={d.statementClosing} canSave={can(user, BOOKS_PERMISSION, "edit") && ready} />
              <p className="mt-2 text-xs text-ink-soft">Saved only when the closing balance you enter equals the books and no line is uncategorized.</p>
            </div>
          </>
        )}
      </Card>

      {d && (
        <Card className="mt-4">
          <h2 className="px-4 pt-4 text-sm font-semibold text-ink">Reconciliation history</h2>
          <table className="mt-2 w-full text-sm">
            <thead className="border-y border-[#ebeaf2] bg-[#f9f9fb] text-[11px] uppercase tracking-[0.04em] text-[#6c718a]">
              <tr><th className="px-4 py-2 text-left">Period</th><th className="px-4 py-2 text-right">Statement</th><th className="px-4 py-2 text-right">Books</th><th className="px-4 py-2 text-right">Lines</th><th className="px-4 py-2 text-left">Status</th><th className="px-4 py-2 text-left">By</th><th className="px-4 py-2" /></tr>
            </thead>
            <tbody>
              {d.history.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-center text-ink-muted">Not reconciled yet.</td></tr>}
              {d.history.map((h, i) => (
                <tr key={h.id} className="border-b border-[#f0f0f4]">
                  <td className="px-4 py-2.5">{formatDate(h.from)} – {formatDate(h.to)}{h.notes && <div className="text-xs text-ink-soft">{h.notes}</div>}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{rs(h.statementClosing)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{rs(h.booksClosing)}</td>
                  <td className="px-4 py-2.5 text-right">{h.lines}</td>
                  <td className={cn("px-4 py-2.5 text-xs font-semibold uppercase", h.status === "reconciled" ? "text-[#1f9d55]" : "text-ink-soft")}>{h.status}{h.undoneBy && <div className="font-normal normal-case">by {h.undoneBy}</div>}</td>
                  <td className="px-4 py-2.5 text-xs text-ink-soft">{h.by}<div>{h.at ? formatDateTime(h.at) : ""}</div></td>
                  <td className="px-4 py-2.5 text-right">{h.status === "reconciled" && i === d.history.findIndex((x) => x.status === "reconciled") && can(user, BOOKS_PERMISSION, "edit") && <UndoReconcileButton id={h.id} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
