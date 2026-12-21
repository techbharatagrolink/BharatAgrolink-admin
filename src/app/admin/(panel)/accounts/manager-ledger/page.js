import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getAccounts, getGeneralLedger } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader, StatCard, StatGrid } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS, BOOKS_PERMISSION, BooksTable, InvoiceLinks, money, sourceLabel, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { PeriodForm, ReportTitle } from "@/components/admin/finance/books/report-parts";

/*
 * Accounts > Accountant > Manager's Ledger (task #140): the statement of account 2404 Sachin Rasaili (Manager).
 * Debit = money given to him (imprest / pay back from the bank); Credit = company expenses he paid himself.
 * A debit balance is company money he still holds; a credit balance is what the company owes him.
 */

export const metadata = { title: "Manager's Ledger" };

const MANAGER_ACCOUNT = "2404";
const PATH = `${BOOKS}/manager-ledger`;

/** Signed GL balance (normal Cr) -> who owes whom. */
function position(balance) {
  const n = Number(balance) || 0;
  if (Math.abs(n) < 0.005) return { label: "Settled", text: "—" };
  return n < 0 ? { label: "Holding with manager", text: `₹${money(-n)}` } : { label: "Company owes manager", text: `₹${money(n)}` };
}

export default async function ManagerLedgerPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Manager's Ledger" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const accounts = await getAccounts({}, user);
  const account = accounts.ok ? accounts.data.find((a) => a.code === MANAGER_ACCOUNT) : null;
  if (!accounts.ok || !account) {
    return (<><PageHeader title="Manager's Ledger" /><Notice tone="warning">{accounts.ok ? `Account ${MANAGER_ACCOUNT} is not in the chart of accounts yet.` : accounts.message}</Notice></>);
  }
  const ledger = await getGeneralLedger({ ...params, accountId: String(account.id) }, user);
  const d = ledger.ok ? ledger.data : null;
  const opening = d ? position(d.opening) : null;
  const closing = d ? position(d.closing) : null;

  return (
    <>
      <PageHeader
        title="Manager's Ledger"
        description={`${account.name}: imprest given to him, company expenses he paid himself, and the balance between them.`}
      />
      <Card>
        <PeriodForm path={PATH} params={params} />
        {!ledger.ok ? <div className="p-4"><Notice tone="warning">{ledger.message}</Notice></div> : (
          <>
            <ReportTitle title={`${account.name} - Ledger`} from={d.from} to={d.to} />
            <div className="px-4 pb-4">
              <StatGrid>
                <StatCard label={`Opening · ${opening.label}`} value={opening.text} tone="neutral" />
                <StatCard label="Given to manager" value={<Amount value={d.totalDebit} />} tone="neutral" />
                <StatCard label="Spent by manager for company" value={<Amount value={d.totalCredit} />} tone="neutral" />
                <StatCard label={`Closing · ${closing.label}`} value={closing.text} />
              </StatGrid>
            </div>
            {d.items.length === 0 ? (
              <EmptyState title="No entries in this period" />
            ) : (
              <BooksTable>
                <thead>
                  <tr>
                    <th className={th}>Date</th>
                    <th className={th}>Particulars</th>
                    <th className={th}>Type</th>
                    <th className={th}>Entry</th>
                    <th className={thR}>Given (₹)</th>
                    <th className={thR}>Spent (₹)</th>
                    <th className={thR}>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="font-semibold">
                    <td className={cn(td, "whitespace-nowrap")}>{formatDate(d.from)}</td>
                    <td className={td} colSpan={5}>Opening balance</td>
                    <td className={cn(tdR, "whitespace-nowrap")}>{opening.text}</td>
                  </tr>
                  {d.items.map((l, i) => {
                    const p = position(l.balance);
                    return (
                      <tr key={`${l.journalId}-${i}`}>
                        <td className={cn(td, "whitespace-nowrap")}>{formatDate(l.date)}</td>
                        <td className={cn(td, "max-w-xl text-xs text-ink-soft")}>
                          {l.description || l.narration}{l.reference ? ` · ${l.reference}` : ""}
                          {l.hasDocuments && <div className="mt-1"><InvoiceLinks journal={l.journalId} /></div>}
                        </td>
                        <td className={cn(td, "whitespace-nowrap")}>{l.source === "bank" ? "Bank transfer" : sourceLabel(l.source)}</td>
                        <td className={td}><Link href={`${BOOKS}/journals/${l.journalId}`} className="text-[#408dfb] hover:underline">{l.journalNo}</Link></td>
                        <td className={tdR}><Amount value={l.debit} /></td>
                        <td className={tdR}><Amount value={l.credit} /></td>
                        <td className={cn(tdR, "whitespace-nowrap")} title={p.label}>
                          {p.text}{p.text !== "—" && <span className="ml-1 text-[11px] text-[#6c718a]">{Number(l.balance) < 0 ? "holding" : "to pay"}</span>}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="border-t border-[#ebeaf2] font-semibold">
                    <td className={td} colSpan={4}>Total · {closing.label}</td>
                    <td className={tdR}><Amount value={d.totalDebit} /></td>
                    <td className={tdR}><Amount value={d.totalCredit} /></td>
                    <td className={cn(tdR, "whitespace-nowrap")}>{closing.text}</td>
                  </tr>
                </tbody>
              </BooksTable>
            )}
          </>
        )}
      </Card>
    </>
  );
}
