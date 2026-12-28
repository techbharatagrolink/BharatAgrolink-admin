import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getAccounts, getGeneralLedger } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/form";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS, BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { AccountLedger } from "@/components/admin/finance/books/account-ledger";
import { PeriodForm } from "@/components/admin/finance/books/report-parts";
import { AccountLedgerBunch, AccountLedgerGrouped, LEDGER_VIEWS, LedgerViewTabs } from "@/components/admin/finance/books/account-ledger-grouped";

export const metadata = { title: "Account Transactions" };

/*
 * Zoho's Account Transactions for one account: opening balance "As On", every posted line (account, transaction
 * details = the other side of the entry, type, transaction#, reference#, debit, credit, running amount Dr/Cr),
 * total debits and credits of the period, closing balance. Opened from the Chart of Accounts ("Show more details").
 */

export default async function AccountTransactionsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Account Transactions" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const [accounts, ledger] = await Promise.all([getAccounts({}, user), getGeneralLedger(params, user)]);
  // accounts, plus group headings whose ledger combines their accounts (COD Receivable = Shiprocket + Delhivery)
  const list = (accounts.ok ? accounts.data : []).filter((a) => !a.isGroup || a.code === "1219");
  const d = ledger.ok ? ledger.data : null;
  const view = LEDGER_VIEWS.some(([k]) => k === params.view) ? params.view : "lines";

  return (
    <>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="text-[13px] text-[#6c718a]">Accountant</div>
          <h1 className="text-[18px] font-medium text-ink">Account Transactions {d && <span className="ml-2 text-[13px] font-normal text-ink-soft">• From {formatDate(d.from)} To {formatDate(d.to)}</span>}</h1>
        </div>
        {d && <Link href={`${BOOKS}/chart-of-accounts/${d.account.id}`} className="text-sm text-[#408dfb] hover:underline">Account details →</Link>}
      </div>
      <Card>
        <PeriodForm searchable path={`${BOOKS}/general-ledger`} params={params} extra={{ accountId: params.accountId, view: view === "lines" ? "" : view }}>
          {view !== "lines" && <input type="hidden" name="view" value={view} />}
          <label className="text-xs text-ink-muted">Account
            <Select name="accountId" defaultValue={params.accountId ?? ""} className="mt-1 w-80" searchable placeholder="Choose an account"
              options={list.map((a) => ({ value: String(a.id), label: `${a.name} (${a.code})` }))} />
          </label>
        </PeriodForm>
        {!ledger.ok ? <div className="p-4"><Notice tone="warning">{ledger.message}</Notice></div> : !d ? (
          <EmptyState title="Choose an account" description="Pick an account above, or open one from the Chart of Accounts." />
        ) : (
          <>
            <LedgerViewTabs path={`${BOOKS}/general-ledger`} period={{ accountId: params.accountId, from: params.from ?? "", to: params.to ?? "", q: params.q ?? "" }} view={view} d={d} />
            {d.q && <p className="px-4 pt-2 text-xs text-ink-soft">{d.matched} line{d.matched === 1 ? "" : "s"} match “{d.q}”. Totals are of these lines; the balance column is the account’s running balance.</p>}
            {view === "lines" ? <AccountLedger d={d} /> : view === "bunch" ? <AccountLedgerBunch d={d} /> : <AccountLedgerGrouped d={d} by={view} path={`${BOOKS}/general-ledger?accountId=${d.account.id}`} />}
          </>
        )}
      </Card>
    </>
  );
}
