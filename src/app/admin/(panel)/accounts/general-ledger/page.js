import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getAccounts, getGeneralLedger } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader, StatCard, StatGrid } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS, BOOKS_PERMISSION, BooksTable, InvoiceLinks, balanceText, sourceLabel, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "General Ledger" };

export default async function GeneralLedgerPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="General Ledger" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const [accounts, ledger] = await Promise.all([getAccounts({}, user), getGeneralLedger(params, user)]);
  const options = (accounts.ok ? accounts.data : []).filter((a) => !a.isGroup).map((a) => ({ value: String(a.id), label: `${a.code} · ${a.name}` }));
  const d = ledger.ok ? ledger.data : null;
  const nb = d?.account?.normalBalance ?? "Dr";

  return (
    <>
      <PageHeader title="General Ledger" description="Every posted line of one account, with the opening balance and a running balance. Default period: this financial year." />
      
      <Card className="mb-4">
        <form method="get" className="grid gap-2 px-4 py-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
          <label className="text-xs text-ink-muted lg:col-span-2">Account<Select name="accountId" defaultValue={params.accountId ?? ""} options={options} placeholder="Choose an account" className="mt-1" /></label>
          <label className="text-xs text-ink-muted">From<Input type="date" name="from" defaultValue={params.from ?? ""} className="mt-1" /></label>
          <label className="text-xs text-ink-muted">To<Input type="date" name="to" defaultValue={params.to ?? ""} className="mt-1" /></label>
          <Button type="submit" size="sm" variant="primary">Show</Button>
        </form>
      </Card>
      {!ledger.ok ? (
        <Notice tone="warning">{ledger.message}</Notice>
      ) : !d ? (
        <Card><EmptyState title="Choose an account" description="Pick an account above, or open one from the Chart of Accounts or the Trial Balance." /></Card>
      ) : (
        <>
          <StatGrid className="mb-4">
            <StatCard label={`Opening · ${formatDate(d.from)}`} value={balanceText(d.opening, nb)} tone="neutral" />
            <StatCard label="Debits" value={<Amount value={d.totalDebit} />} tone="neutral" />
            <StatCard label="Credits" value={<Amount value={d.totalCredit} />} tone="neutral" />
            <StatCard label={`Closing · ${formatDate(d.to)}`} value={balanceText(d.closing, nb)} />
          </StatGrid>
          <Card>
            <div className="border-b border-line px-4 py-3 text-sm font-semibold text-ink">
              <span className="tabular text-ink-muted">{d.account.code}</span> {d.account.name}
              <span className="ml-2 text-xs font-normal text-ink-muted">normal balance {nb}</span>
            </div>
            {d.items.length === 0 ? (
              <EmptyState title="No entries in this period" />
            ) : (
              <BooksTable>
                <thead>
                  <tr>
                    <th className={th}>Date</th>
                    <th className={th}>Entry</th>
                    <th className={th}>Source</th>
                    <th className={th}>Narration</th>
                    <th className={thR}>Debit (₹)</th>
                    <th className={thR}>Credit (₹)</th>
                    <th className={thR}>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((l, i) => (
                    <tr key={`${l.journalId}-${i}`}>
                      <td className={cn(td, "whitespace-nowrap")}>{formatDate(l.date)}</td>
                      <td className={td}><Link href={`${BOOKS}/journals/${l.journalId}`} className="text-[#408dfb] hover:underline">{l.journalNo}</Link></td>
                      <td className={td}>{sourceLabel(l.source)}</td>
                      <td className={cn(td, "text-xs text-ink-soft")}>
                        {l.description || l.narration}{l.reference ? ` · ${l.reference}` : ""}
                        {l.hasDocuments && <div className="mt-1"><InvoiceLinks journal={l.journalId} /></div>}
                      </td>
                      <td className={tdR}><Amount value={l.debit} /></td>
                      <td className={tdR}><Amount value={l.credit} /></td>
                      <td className={cn(tdR, "tabular whitespace-nowrap")}>{balanceText(l.balance, nb)}</td>
                    </tr>
                  ))}
                </tbody>
              </BooksTable>
            )}
          </Card>
        </>
      )}
    </>
  );
}
