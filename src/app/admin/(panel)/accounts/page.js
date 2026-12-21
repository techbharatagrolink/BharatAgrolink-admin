import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getAccounts, getBooksSettings, getRuleExceptions } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader, StatCard, StatGrid } from "@/components/ui/page";
import { Card, CardHeader } from "@/components/ui/card";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS, BOOKS_PERMISSION, BooksTable, balanceText, money, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "Accounts" };

/** Sum of the balances (on each account's normal side) of the postable accounts whose code starts with a prefix. */
function sumOf(accounts, test) {
  return accounts.filter((a) => !a.isGroup && test(a)).reduce((s, a) => s + (Number(a.balance) || 0), 0);
}

const WATCH = ["1101", "1210", "1220", "1221", "1301", "1302", "2201", "2202", "2310", "1404"];

export default async function AccountsHome() {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Accounts" /><PermissionDenied module="Accounts" /></>);
  const [accounts, settings, exceptions] = await Promise.all([getAccounts({}, user), getBooksSettings(user), getRuleExceptions(user)]);
  if (!accounts.ok) return (<><PageHeader title="Accounts" /><Notice tone="warning">{accounts.message}</Notice></>);
  const list = accounts.data ?? [];
  const income = sumOf(list, (a) => a.accountClass === "income");
  const expense = sumOf(list, (a) => a.accountClass === "expense");
  const receivable = sumOf(list, (a) => a.code.startsWith("12"));
  const sellerPayable = sumOf(list, (a) => a.code === "2201");
  const open = exceptions.ok && Array.isArray(exceptions.data) ? exceptions.data : [];
  const s = settings.ok ? settings.data : null;

  return (
    <>
      <PageHeader
        title="Accounts"
        description={s ? `Books from ${s.booksStart ?? "—"}${s.lockDate ? ` · locked up to ${s.lockDate}` : ""} · entries are posted automatically from orders, payments and couriers.` : undefined}
      />
      <StatGrid>
        <StatCard label="Income" value={`₹${money(income)}`} hint="Service, shipping fee, advance kept" href={`${BOOKS}/trial-balance`} />
        <StatCard label="Expenses" value={`₹${money(expense)}`} hint="Courier, RTO freight, gateway fees, discounts" href={`${BOOKS}/trial-balance`} />
        <StatCard label="Profit (so far)" value={`₹${money(income - expense)}`} tone={income - expense >= 0 ? "success" : "danger"} href={`${BOOKS}/trial-balance`} />
        <StatCard label="To receive" value={`₹${money(receivable)}`} hint="Razorpay + COD with couriers" />
        <StatCard label="Seller payable" value={`₹${money(sellerPayable)}`} hint="Owed to sellers (NRV less TCS)" />
        <StatCard label="Open exceptions" value={String(open.length)} hint="Lines the rules could not post" href={`${BOOKS}/settings`} tone={open.length ? "warning" : "success"} />
      </StatGrid>
      <Card className="mt-4">
        <CardHeader title="Key balances" description="Click an account to see its entries." />
        <BooksTable>
          <thead><tr><th className={th}>Account</th><th className={thR}>Balance</th></tr></thead>
          <tbody>
            {WATCH.map((code) => list.find((a) => a.code === code)).filter(Boolean).map((a) => (
              <tr key={a.id}>
                <td className={td}><Link href={`${BOOKS}/general-ledger?accountId=${a.id}`} className="hover:text-[#408dfb] hover:underline">{a.code} · {a.name}</Link></td>
                <td className={tdR}>{balanceText(a.balance, a.normalBalance)}</td>
              </tr>
            ))}
          </tbody>
        </BooksTable>
      </Card>
    </>
  );
}
