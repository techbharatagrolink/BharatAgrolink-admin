import Link from "next/link";
import { ChevronDown, X } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { getAccounts, getGeneralLedger } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { AccountDialog } from "@/components/admin/finance/books/account-dialog";
import { BOOKS, BOOKS_PERMISSION, CLASS_LABEL, money } from "@/components/admin/finance/books/books-parts";
import { AccountLedger } from "@/components/admin/finance/books/account-ledger";
import { PeriodForm } from "@/components/admin/finance/books/report-parts";
import { AccountLedgerBunch, AccountLedgerGrouped, LEDGER_VIEWS, LedgerViewTabs } from "@/components/admin/finance/books/account-ledger-grouped";

export const metadata = { title: "Account" };

/*
 * One account, laid out like Zoho Books' Chart of Accounts: the accounts list on the left, the account on the right
 * with its type, Edit, CLOSING BALANCE (Dr / Cr), description and, under it, the account's full ledger (Account
 * Transactions with opening, every entry, running balance and closing) for the period picked (default: books start
 * to today).
 */

const BOOKS_START = "2026-04-01";

function withDepth(accounts) {
  const byCode = new Map(accounts.map((a) => [a.code, a]));
  const depth = (a, seen = 0) => (a.parentCode && byCode.has(a.parentCode) && seen < 6 ? 1 + depth(byCode.get(a.parentCode), seen + 1) : 0);
  return accounts.map((a) => ({ ...a, depth: depth(a) }));
}

function closingText(n, nb) {
  const v = Number(n) || 0;
  const side = v === 0 ? nb : v > 0 ? nb : nb === "Dr" ? "Cr" : "Dr";
  return { amount: `₹${money(Math.abs(v)) === "—" ? "0.00" : money(Math.abs(v))}`, side };
}

export default async function AccountDetailsPage({ params, searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Account" /><PermissionDenied module="Books" /></>);
  const { id } = await params;
  const sp = await searchParams;
  const period = { from: sp.from || BOOKS_START, to: sp.to || "", q: sp.q || "" };
  const view = LEDGER_VIEWS.some(([k]) => k === sp.view) ? sp.view : "lines";
  const [accounts, ledger] = await Promise.all([getAccounts({}, user), getGeneralLedger({ accountId: id, ...period, showReversed: sp.showReversed }, user)]);
  const all = accounts.ok ? withDepth(accounts.data ?? []) : [];
  const a = all.find((x) => String(x.id) === String(id));
  if (!a) return (<><PageHeader title="Account" /><Notice tone="warning">{accounts.ok ? "Account not found." : accounts.message}</Notice></>);
  const groups = all.filter((x) => x.isGroup);
  const superAdmin = Boolean(user.role?.superAdmin);
  const d = ledger.ok ? ledger.data : null;
  // The card shows the balance today, whatever period the ledger below is run for.
  const closing = closingText(a.balance ?? d?.closing, a.normalBalance);
  const parent = all.find((x) => x.code === a.parentCode);

  return (
    <div className="-mx-3 -mt-5 flex min-h-[calc(100vh-4rem)] bg-white sm:-mx-5 lg:-mx-6">
      {/* accounts list */}
      <aside className="hidden w-[340px] shrink-0 flex-col border-r border-[#ebeaf2] lg:flex">
        <div className="flex items-center justify-between border-b border-[#ebeaf2] px-4 py-3">
          <Link href={`${BOOKS}/chart-of-accounts`} className="inline-flex items-center gap-1 text-[17px] font-medium text-ink">All Accounts <ChevronDown className="size-4 text-[#408dfb]" /></Link>
          {superAdmin && <AccountDialog groups={groups} />}
        </div>
        <ul className="flex-1 overflow-y-auto">
          {all.map((x) => (
            <li key={x.id}>
              {x.isGroup ? (
                <div className="border-b border-[#f0f0f4] bg-[#fafafc] px-4 py-2 text-[13px] font-semibold text-ink" style={{ paddingLeft: `${16 + x.depth * 14}px` }}>{x.name}</div>
              ) : (
                <Link href={`${BOOKS}/chart-of-accounts/${x.id}`}
                  className={cn("block border-b border-[#f0f0f4] py-2.5 pr-4 hover:bg-[#f7f9fc]", String(x.id) === String(id) && "bg-[#eef1f8]", !x.isActive && "opacity-55")}
                  style={{ paddingLeft: `${16 + x.depth * 14}px` }}>
                  <div className="text-[14px] text-ink">{x.name}</div>
                  <div className="text-[12px] text-[#6c718a]">{x.detailType || CLASS_LABEL[x.accountClass]}</div>
                </Link>
              )}
            </li>
          ))}
        </ul>
      </aside>

      {/* account */}
      <section className="min-w-0 flex-1">
        <div className="flex items-start justify-between border-b border-[#ebeaf2] px-6 py-3">
          <div>
            <div className="text-[12px] text-[#6c718a]">{a.detailType || CLASS_LABEL[a.accountClass]}</div>
            <h1 className="text-[20px] font-medium text-ink">{a.name}</h1>
          </div>
          <Link href={`${BOOKS}/chart-of-accounts`} title="Close" className="mt-2 text-[#d6475d]"><X className="size-5" /></Link>
        </div>
        <div className="flex items-center gap-2 border-b border-[#ebeaf2] bg-[#fafafc] px-4 py-1.5">
          {superAdmin ? <AccountDialog account={a} groups={groups} /> : <span className="text-xs text-ink-muted">Only the Super Admin can edit accounts.</span>}
        </div>

        <div className="border-b-2 border-dashed border-[#c9d6ea] bg-[#f7faff] px-6 py-5">
          <div className="text-[13px] uppercase tracking-wide text-[#6c718a]">Closing Balance</div>
          <div className="mt-1"><span className="text-[24px] tabular-nums text-[#408dfb]">{closing.amount}</span> <span className="text-[14px] text-[#408dfb]">({closing.side})</span></div>
          <p className="mt-3 text-[14px] leading-6 text-ink">
            <em className="text-ink-soft">Description</em> : {a.note || "—"}
          </p>
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-[12px] text-[#6c718a]">
            <span>Code {a.code}</span>
            {parent && <span>Under {parent.name}</span>}
            <span>Normal balance {a.normalBalance}</span>
            {!a.isActive && <span className="text-[#d6475d]">Inactive</span>}
          </div>
        </div>

        <div className="py-4">
          <h2 className="mb-1 px-6 text-[18px] text-ink">Account Transactions</h2>
          <PeriodForm searchable path={`${BOOKS}/chart-of-accounts/${a.id}`} params={period} extra={{ view: view === "lines" ? "" : view }}>
            {view !== "lines" && <input type="hidden" name="view" value={view} />}
          </PeriodForm>
          <LedgerViewTabs path={`${BOOKS}/chart-of-accounts/${a.id}`} period={period} view={view} d={d} />
          {d?.q && <p className="px-6 pt-2 text-xs text-ink-soft">{d.matched} line{d.matched === 1 ? "" : "s"} match “{d.q}”. Totals are of these lines; the balance column is the account’s running balance.</p>}
          {!ledger.ok ? <div className="p-4"><Notice tone="warning">{ledger.message}</Notice></div>
            : d ? (view === "lines" ? <AccountLedger d={d} showAccountColumn={false} /> : view === "bunch" ? <AccountLedgerBunch d={d} /> : <AccountLedgerGrouped d={d} by={view} path={`${BOOKS}/chart-of-accounts/${a.id}`} />) : null}
          <div className="px-6 pt-3 text-[13px]">
            <Link href={`${BOOKS}/general-ledger?accountId=${a.id}&from=${period.from}${period.to ? `&to=${period.to}` : ""}`} className="text-[#408dfb] hover:underline">Open as a report</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
