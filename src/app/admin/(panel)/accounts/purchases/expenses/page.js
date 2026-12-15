import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getExpenses } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { Button, ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { JournalLink, listHref, Pager, PURCHASES, rupee } from "@/components/admin/finance/purchases/purchase-parts";

export const metadata = { title: "Expenses" };

export default async function ExpensesPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Expenses" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const result = await getExpenses(sp, user);
  const d = result.ok ? result.data : null;
  const base = `${PURCHASES}/expenses`;
  const keep = { q: sp.q, from: sp.from, to: sp.to, vendorId: sp.vendorId, accountCode: sp.accountCode };

  return (
    <>
      <PageHeader
        title="Expenses"
        description="Spends paid at once (courier freight, rent, software…). Saving posts the entry; editing reverses it and posts again."
        actions={(
          <div className="flex gap-2">
            <ButtonLink href={`/admin/accounts/reports/expenses-by-category`}>By category</ButtonLink>
            {can(user, BOOKS_PERMISSION, "add") && <ButtonLink href={`${base}/new`} variant="primary">+ New</ButtonLink>}
          </div>
        )}
      />
      <Card>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <label className="text-xs text-ink-muted">Search<Input name="q" defaultValue={sp.q ?? ""} placeholder="Invoice#, vendor, notes" className="mt-1 w-64" /></label>
          <label className="text-xs text-ink-muted">From<Input type="date" name="from" defaultValue={sp.from ?? ""} className="mt-1" /></label>
          <label className="text-xs text-ink-muted">To<Input type="date" name="to" defaultValue={sp.to ?? ""} className="mt-1" /></label>
          <Button type="submit" size="sm" variant="primary">Filter</Button>
          <ButtonLink href={base} size="sm">Clear</ButtonLink>
          {d && <span className="ml-auto text-xs text-ink-muted">{d.total} expense{d.total === 1 ? "" : "s"} · {rupee(d.amount)}</span>}
        </form>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <BooksTable>
              <thead>
                <tr>
                  <th className={th}>Date</th><th className={th}>Expense account</th><th className={th}>Invoice#</th><th className={th}>Vendor</th>
                  <th className={th}>Paid through</th><th className={th}>Entry</th><th className={thR}>Tax</th><th className={thR}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.length === 0 && <tr><td colSpan={8} className={cn(td, "py-8 text-center text-ink-muted")}>No expenses in this period.</td></tr>}
                {d.rows.map((e) => (
                  <tr key={e.id}>
                    <td className={td}><Link href={`${base}/${e.id}`} className="text-brand-700 hover:underline">{formatDate(e.date)}</Link></td>
                    <td className={td}>{e.expenseAccountName ?? e.expenseAccountCode}{e.reverseCharge && <span className="ml-1 text-xs text-warning-ink">(RCM)</span>}</td>
                    <td className={td}>{e.invoiceNo ?? ""}</td>
                    <td className={td}>{e.vendorId ? <Link href={`${PURCHASES}/vendors/${e.vendorId}`} className="hover:underline">{e.vendorName}</Link> : ""}</td>
                    <td className={td}>{e.paidThroughName ?? e.paidThroughCode}</td>
                    <td className={td}><JournalLink id={e.journalId} no={e.journalNo} /></td>
                    <td className={tdR}><Amount value={e.cgst + e.sgst + e.igst} /></td>
                    <td className={tdR}><Amount value={e.total} /></td>
                  </tr>
                ))}
              </tbody>
            </BooksTable>
            <Pager data={d} href={(p) => listHref(base, keep, { page: p })} />
          </>
        )}
      </Card>
    </>
  );
}
