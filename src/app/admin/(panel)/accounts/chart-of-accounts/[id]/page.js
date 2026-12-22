import Link from "next/link";
import { ChevronDown, X } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { getAccounts, getGeneralLedger } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AccountDialog } from "@/components/admin/finance/books/account-dialog";
import { BOOKS, BOOKS_PERMISSION, CLASS_LABEL, money, txnType } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "Account" };

/*
 * One account, laid out like Zoho Books' Chart of Accounts: the accounts list on the left, the account on the right
 * with its type, Edit, CLOSING BALANCE (Dr / Cr), description and Recent Transactions; "Show more details" opens the
 * Account Transactions report of the account.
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

export default async function AccountDetailsPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Account" /><PermissionDenied module="Books" /></>);
  const { id } = await params;
  const [accounts, ledger] = await Promise.all([getAccounts({}, user), getGeneralLedger({ accountId: id, from: BOOKS_START }, user)]);
  const all = accounts.ok ? withDepth(accounts.data ?? []) : [];
  const a = all.find((x) => String(x.id) === String(id));
  if (!a) return (<><PageHeader title="Account" /><Notice tone="warning">{accounts.ok ? "Account not found." : accounts.message}</Notice></>);
  const groups = all.filter((x) => x.isGroup);
  const superAdmin = Boolean(user.role?.superAdmin);
  const d = ledger.ok ? ledger.data : null;
  const recent = d ? [...d.items].reverse().slice(0, 5) : [];
  const closing = closingText(d ? d.closing : a.balance, a.normalBalance);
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
            {a.zohoName && <span>Zoho: {a.zohoName}</span>}
            {!a.isActive && <span className="text-[#d6475d]">Inactive</span>}
          </div>
        </div>

        <div className="px-6 py-6">
          <h2 className="mb-3 text-[18px] text-ink">Recent Transactions</h2>
          {!ledger.ok ? <Notice tone="warning">{ledger.message}</Notice> : (
            <table className="w-full border-collapse text-[14px]">
              <thead>
                <tr className="border-y border-[#ebeaf2] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#21263c]">
                  <th className="px-4 py-3 text-left">Date</th><th className="px-4 py-3 text-left">Transaction Details</th><th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-right">Debit</th><th className="px-4 py-3 text-right">Credit</th>
                </tr>
              </thead>
              <tbody>
                {recent.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-ink-muted">No transactions yet.</td></tr>}
                {recent.map((l, i) => (
                  <tr key={`${l.journalId}-${i}`} className="border-b border-[#f0f0f4]">
                    <td className="whitespace-nowrap px-4 py-4">{formatDate(l.date)}</td>
                    <td className="px-4 py-4"><Link href={`${BOOKS}/journals/${l.journalId}`} className="hover:text-[#408dfb]">{l.against[0] ?? l.reference ?? "--"}</Link></td>
                    <td className="whitespace-nowrap px-4 py-4">{txnType(l.source)}</td>
                    <td className="whitespace-nowrap px-4 py-4 text-right tabular-nums">{l.debit ? `₹${money(l.debit)}` : ""}</td>
                    <td className="whitespace-nowrap px-4 py-4 text-right tabular-nums">{l.credit ? `₹${money(l.credit)}` : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Link href={`${BOOKS}/general-ledger?accountId=${a.id}&from=${BOOKS_START}`} className="mt-4 inline-block text-[14px] text-[#408dfb] underline">Show more details</Link>
        </div>
      </section>
    </div>
  );
}
