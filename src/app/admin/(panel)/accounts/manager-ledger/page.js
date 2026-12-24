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
 * Accounts > Accountant > Employee Reimbursements (task #140): the statement of one People & Founders account (group
 * 2400: Employee Reimbursement Payable, the manager's account, founder / co-founder expense payable ...), picked on
 * top (?code=). Debit = money given to the person (imprest / pay back from the bank); Credit = company expenses they
 * paid themselves. A debit balance is company money they still hold; a credit balance is what the company owes them.
 */

export const metadata = { title: "Employee Reimbursements" };

const TITLE = "Employee Reimbursements";
const PEOPLE_GROUP = "2400";
const DEFAULT_ACCOUNT = "2404";
const PATH = `${BOOKS}/manager-ledger`;

/** Signed GL balance (normal Cr) -> who owes whom. */
function position(balance) {
  const n = Number(balance) || 0;
  if (Math.abs(n) < 0.005) return { label: "Settled", text: "—" };
  return n < 0 ? { label: "Holding with employee", text: `₹${money(-n)}` } : { label: "Company owes employee", text: `₹${money(n)}` };
}

export default async function ManagerLedgerPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title={TITLE} /><PermissionDenied module="Books" /></>);
  const { code, ...params } = await searchParams;
  const accounts = await getAccounts({}, user);
  const people = accounts.ok ? accounts.data.filter((a) => a.parentCode === PEOPLE_GROUP && !a.isGroup && a.isActive) : [];
  const account = people.find((a) => a.code === code) ?? people.find((a) => a.code === DEFAULT_ACCOUNT) ?? people[0];
  if (!accounts.ok || !account) {
    return (<><PageHeader title={TITLE} /><Notice tone="warning">{accounts.ok ? "No People & Founders accounts in the chart of accounts yet." : accounts.message}</Notice></>);
  }
  const ledger = await getGeneralLedger({ ...params, accountId: String(account.id) }, user);
  const keep = new URLSearchParams(Object.entries({ from: params.from, to: params.to }).filter(([, v]) => v)).toString();
  const d = ledger.ok ? ledger.data : null;
  const opening = d ? position(d.opening) : null;
  const closing = d ? position(d.closing) : null;

  return (
    <>
      <PageHeader
        title={TITLE}
        description={`${account.name}: money given to the person, company expenses they paid themselves, and the balance between them.`}
      />
      <div className="mb-3 flex flex-wrap gap-2">
        {people.map((a) => (
          <Link key={a.code} href={`${PATH}?${new URLSearchParams({ code: a.code })}${keep ? `&${keep}` : ""}`}
            className={cn("rounded-full border px-3 py-1 text-[13px]", a.code === account.code ? "border-[#408dfb] bg-[#eef4ff] text-[#21263c]" : "border-line text-ink-soft hover:border-[#408dfb]")}>
            {a.name}
          </Link>
        ))}
      </div>
      <Card>
        <PeriodForm path={PATH} params={params} extra={{ code: account.code }}>
          <input type="hidden" name="code" value={account.code} />
        </PeriodForm>
        {!ledger.ok ? <div className="p-4"><Notice tone="warning">{ledger.message}</Notice></div> : (
          <>
            <ReportTitle title={`${account.name} - Ledger`} from={d.from} to={d.to} />
            <div className="px-4 pb-4">
              <StatGrid>
                <StatCard label={`Opening · ${opening.label}`} value={opening.text} tone="neutral" />
                <StatCard label="Given to employee" value={<Amount value={d.totalDebit} />} tone="neutral" />
                <StatCard label="Spent by employee for company" value={<Amount value={d.totalCredit} />} tone="neutral" />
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
