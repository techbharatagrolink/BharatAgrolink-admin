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
 * Accounts > Banking > Wallets (task #140): the ledger of one prepaid wallet (group 1300: Meta Wallet, Shiprocket,
 * Delhivery), picked on top (?code=, default 1304 Meta Wallet). Debit = money put into the wallet (top-up from HDFC or
 * card); Credit = money the wallet paid (Meta ad invoices with their GST, courier charges). A debit balance is money
 * still in the wallet; a credit balance means more was spent than the books show as topped up (a top-up or the
 * opening balance is missing).
 */

export const metadata = { title: "Wallet Ledger" };

const TITLE = "Wallet Ledger";
const WALLET_GROUP = "1300";
const DEFAULT_ACCOUNT = "1304";
const PATH = `${BOOKS}/wallet-ledger`;

/** Signed GL balance (normal Dr) -> money in the wallet or short. */
function position(balance) {
  const n = Number(balance) || 0;
  if (Math.abs(n) < 0.005) return { label: "Nil", text: "—", short: false };
  return n > 0 ? { label: "In wallet", text: `₹${money(n)}`, short: false } : { label: "Short (top-ups missing in books)", text: `₹${money(-n)}`, short: true };
}

const typeOf = (l) => {
  if (l.source === "meta_invoice") return "Meta ads invoice";
  if (l.source === "meta_topup") return "Top-up (card)";
  if (l.source === "bank") return Number(l.debit) > 0 ? "Top-up (HDFC)" : "Refund to HDFC";
  return sourceLabel(l.source);
};

export default async function WalletLedgerPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title={TITLE} /><PermissionDenied module="Books" /></>);
  const { code, ...params } = await searchParams;
  const accounts = await getAccounts({}, user);
  const wallets = accounts.ok ? accounts.data.filter((a) => a.parentCode === WALLET_GROUP && !a.isGroup && a.isActive) : [];
  const account = wallets.find((a) => a.code === code) ?? wallets.find((a) => a.code === DEFAULT_ACCOUNT) ?? wallets[0];
  if (!accounts.ok || !account) {
    return (<><PageHeader title={TITLE} /><Notice tone="warning">{accounts.ok ? "No wallet accounts (group 1300) in the chart of accounts yet." : accounts.message}</Notice></>);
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
        description={`${account.name}: money put into the wallet, money it paid, and what is left in it.`}
      />
      <div className="mb-3 flex flex-wrap gap-2">
        {wallets.map((a) => (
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
                <StatCard label="Top-ups (money in)" value={<Amount value={d.totalDebit} />} tone="neutral" />
                <StatCard label="Paid from wallet (money out)" value={<Amount value={d.totalCredit} />} tone="neutral" />
                <StatCard label={`Closing · ${closing.label}`} value={closing.text} />
              </StatGrid>
              {closing.short && (
                <div className="mt-3"><Notice tone="warning">The wallet paid more than the books show as put in. A top-up (bank or card) or the wallet&apos;s balance on the books start date is not in the books yet.</Notice></div>
              )}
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
                    <th className={th}>Reference#</th>
                    <th className={th}>Entry</th>
                    <th className={thR}>Top-up (₹)</th>
                    <th className={thR}>Paid (₹)</th>
                    <th className={thR}>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="font-semibold">
                    <td className={cn(td, "whitespace-nowrap")}>{formatDate(d.from)}</td>
                    <td className={td} colSpan={6}>Opening balance</td>
                    <td className={cn(tdR, "whitespace-nowrap")}>{opening.text}{opening.short && <span className="ml-1 text-[11px] text-[#d6475d]">short</span>}</td>
                  </tr>
                  {d.items.map((l, i) => {
                    const p = position(l.balance);
                    return (
                      <tr key={`${l.journalId}-${i}`}>
                        <td className={cn(td, "whitespace-nowrap")}>{formatDate(l.date)}</td>
                        <td className={cn(td, "max-w-xl text-xs text-ink-soft")}>
                          {l.against?.length > 0 && <div className="text-[13px] text-ink">{l.against.slice(0, 2).join(", ")}</div>}
                          {l.description || l.narration}
                          {l.hasDocuments && <div className="mt-1"><InvoiceLinks journal={l.journalId} /></div>}
                        </td>
                        <td className={cn(td, "whitespace-nowrap")}>{typeOf(l)}</td>
                        <td className={cn(td, "break-all text-xs")}>{l.reference ?? ""}</td>
                        <td className={td}><Link href={`${BOOKS}/journals/${l.journalId}`} className="text-[#408dfb] hover:underline">{l.journalNo}</Link></td>
                        <td className={tdR}><Amount value={l.debit} /></td>
                        <td className={tdR}><Amount value={l.credit} /></td>
                        <td className={cn(tdR, "whitespace-nowrap")} title={p.label}>
                          {p.text}{p.short && <span className="ml-1 text-[11px] text-[#d6475d]">short</span>}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="border-t border-[#ebeaf2] font-semibold">
                    <td className={td} colSpan={5}>Total · {closing.label}</td>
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
