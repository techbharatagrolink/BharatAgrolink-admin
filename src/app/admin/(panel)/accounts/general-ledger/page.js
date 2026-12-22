import Link from "next/link";
import { FileText } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { getAccounts, getGeneralLedger } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/form";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS, BOOKS_PERMISSION, invoiceHref, money, sourceLabel, txnType } from "@/components/admin/finance/books/books-parts";
import { PeriodForm } from "@/components/admin/finance/books/report-parts";

export const metadata = { title: "Account Transactions" };

/*
 * Zoho's Account Transactions for one account: opening balance "As On", every posted line (account, transaction
 * details = the other side of the entry, type, transaction#, reference#, debit, credit, running amount Dr/Cr),
 * total debits and credits of the period, closing balance. Opened from the Chart of Accounts ("Show more details").
 */

const zth = "border-y border-[#ebeaf2] px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6c718a] whitespace-nowrap";
const zthR = cn(zth, "text-right");
const ztd = "border-b border-[#f0f0f4] px-4 py-3 align-top text-[14px]";
const ztdR = cn(ztd, "text-right tabular-nums whitespace-nowrap");
const blue = "text-[#408dfb]";

/** Signed running amount -> "2,558.71 Dr" on the account's normal side. */
function drCr(n, nb) {
  const v = Number(n) || 0;
  if (v === 0) return "0.00";
  const side = v > 0 ? nb : nb === "Dr" ? "Cr" : "Dr";
  return `${money(Math.abs(v))} ${side}`;
}
/** Balance on its own side column: [debit, credit]. */
function sideOf(n, nb) {
  const v = Number(n) || 0;
  if (v === 0) return ["0.00", ""];
  const dr = (v > 0 && nb === "Dr") || (v < 0 && nb === "Cr");
  return dr ? [money(Math.abs(v)), ""] : ["", money(Math.abs(v))];
}

export default async function AccountTransactionsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Account Transactions" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const [accounts, ledger] = await Promise.all([getAccounts({}, user), getGeneralLedger(params, user)]);
  const list = (accounts.ok ? accounts.data : []).filter((a) => !a.isGroup);
  const d = ledger.ok ? ledger.data : null;
  const nb = d?.account?.normalBalance ?? "Dr";
  const [openDr, openCr] = d ? sideOf(d.opening, nb) : ["", ""];
  const [closeDr, closeCr] = d ? sideOf(d.closing, nb) : ["", ""];

  return (
    <>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="text-[13px] text-[#6c718a]">Accountant</div>
          <h1 className="text-[18px] font-medium text-ink">Account Transactions {d && <span className="ml-2 text-[13px] font-normal text-ink-soft">• From {formatDate(d.from)} To {formatDate(d.to)}</span>}</h1>
        </div>
        {d && <Link href={`${BOOKS}/chart-of-accounts/${d.account.id}`} className={cn(blue, "text-sm hover:underline")}>Account details →</Link>}
      </div>
      <Card>
        <PeriodForm path={`${BOOKS}/general-ledger`} params={params} extra={{ accountId: params.accountId }}>
          <label className="text-xs text-ink-muted">Account
            <Select name="accountId" defaultValue={params.accountId ?? ""} className="mt-1 w-72">
              <option value="">Choose an account</option>
              {list.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.code})</option>)}
            </Select>
          </label>
        </PeriodForm>
        {!ledger.ok ? <div className="p-4"><Notice tone="warning">{ledger.message}</Notice></div> : !d ? (
          <EmptyState title="Choose an account" description="Pick an account above, or open one from the Chart of Accounts." />
        ) : (
          <>
            <div className="px-4 pt-7 pb-5 text-center">
              <p className="text-[13px] text-[#6c718a]">Agrolink Manufacturing Pvt. Ltd.</p>
              <h2 className="mt-1 text-xl font-normal text-[#21263c]">Account Transactions</h2>
              <p className="mt-1 text-[13px]"><span className="text-[#6c718a]">Basis : </span>Accrual</p>
              <p className="mt-2 text-[17px] text-[#21263c]">{d.account.name}</p>
              <p className="mt-1 text-[13px] text-[#21263c]">From {formatDate(d.from)} To {formatDate(d.to)}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] border-collapse">
                <thead>
                  <tr>
                    <th className={zth}>Date</th><th className={zth}>Account</th><th className={zth}>Transaction Details</th><th className={zth}>Transaction Type</th>
                    <th className={zth}>Transaction#</th><th className={zth}>Reference#</th><th className={zthR}>Debit</th><th className={zthR}>Credit</th><th className={zthR}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className={cn(ztd, "whitespace-nowrap")}>As On {formatDate(d.from)}</td>
                    <td className={ztd} colSpan={5}>Opening Balance</td>
                    <td className={ztdR}>{openDr}</td><td className={ztdR}>{openCr}</td><td className={ztdR} />
                  </tr>
                  {d.items.length === 0 && <tr><td colSpan={9} className={cn(ztd, "py-8 text-center text-ink-muted")}>No transactions in this period.</td></tr>}
                  {d.items.map((l, i) => {
                    const amt = (nb === "Dr" ? 1 : -1) * (l.debit - l.credit);
                    return (
                      <tr key={`${l.journalId}-${i}`} className="hover:bg-[#f7f9fc]">
                        <td className={cn(ztd, "whitespace-nowrap")}>{formatDate(l.date)}</td>
                        <td className={ztd}>{d.account.name}</td>
                        <td className={cn(ztd, "max-w-xs text-[13px]")}>
                          {l.against.length > 0 && <div>{l.against.slice(0, 2).join(", ")}{l.against.length > 2 ? ` +${l.against.length - 2}` : ""}</div>}
                          <div className="text-[12px] text-ink-soft">{l.description || l.narration}</div>
                          {l.hasDocuments && (
                            <a href={invoiceHref({ journal: l.journalId })} target="_blank" rel="noopener noreferrer" title="View document" className={cn(blue, "mt-1 inline-flex")}><FileText className="size-3.5" /></a>
                          )}
                        </td>
                        <td className={cn(ztd, "whitespace-nowrap")}>{txnType(l.source)}<div className="text-[11px] text-ink-muted">{sourceLabel(l.source)}</div></td>
                        <td className={cn(ztd, "whitespace-nowrap")}><Link href={`${BOOKS}/journals/${l.journalId}`} className={cn(blue, "hover:underline")}>{l.journalNo}</Link></td>
                        <td className={cn(ztd, "break-all text-[13px]")}>{l.reference ?? ""}</td>
                        <td className={cn(ztdR, blue)}>{l.debit ? money(l.debit) : ""}</td>
                        <td className={cn(ztdR, blue)}>{l.credit ? money(l.credit) : ""}</td>
                        <td className={cn(ztdR, blue)}>{drCr(amt, nb)}</td>
                      </tr>
                    );
                  })}
                  <tr className="font-medium">
                    <td className={ztd} />
                    <td className={ztd} colSpan={5}>Total Debits and Credits ({formatDate(d.from)} - {formatDate(d.to)})</td>
                    <td className={ztdR}>{money(d.totalDebit)}</td><td className={ztdR}>{money(d.totalCredit)}</td><td className={ztdR} />
                  </tr>
                  <tr className="font-medium">
                    <td className={cn(ztd, "whitespace-nowrap")}>As On {formatDate(d.to)}</td>
                    <td className={ztd} colSpan={5}>Closing Balance</td>
                    <td className={ztdR}>{closeDr}</td><td className={ztdR}>{closeCr}</td><td className={ztdR} />
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
