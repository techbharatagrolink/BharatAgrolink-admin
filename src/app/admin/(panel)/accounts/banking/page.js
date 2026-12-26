import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getBankAccounts } from "@/lib/services/admin/finance-banking";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { BOOKS, BOOKS_PERMISSION, money } from "@/components/admin/finance/books/books-parts";
import { RunBankingButton, UploadStatement } from "@/components/admin/finance/banking/banking-forms";

export const metadata = { title: "Banking" };

const AUTO = [
  { source: "seller_payout", label: "Seller payouts", how: "Payout marked paid with its HDFC UTR → Dr Seller Payable / Cr HDFC" },
  { source: "razorpay_settlement", label: "Razorpay settlements", how: "Razorpay settlement recon → Dr HDFC / Cr Razorpay Receivable" },
  { source: "order_refund", label: "Refunds (cancelled orders)", how: "Razorpay refund → Dr Order Clearing / Cr Razorpay Receivable" },
  { source: "courier_wallet", label: "Delhivery wallet charges", how: "WhatsApp / monthly charges and credit notes in the wallet → Freight + CGST/SGST" },
  { source: "meta_invoice", label: "Meta ads invoices", how: "Meta tax invoice PDFs from Google Drive → Dr Advertising + Input IGST / Cr Meta Wallet (HDFC payments to Facebook → Dr Meta Wallet / Cr HDFC)" },
  { source: "bank", label: "Bank lines by rule / suspense", how: "Statement lines no entry explains → rule account, else Bank Suspense" },
];

export default async function BankingPage() {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Banking" /><PermissionDenied module="Accounts" /></>);
  const result = await getBankAccounts(user);
  const accounts = result.ok ? result.data ?? [] : [];
  const banks = accounts.filter((a) => a.lines > 0 || a.code === "1101");

  return (
    <>
      <PageHeader
        title="Banking"
        description="Every bank line is explained automatically: matched to an entry already in the books, else posted by a rule, else parked in Bank Suspense until a rule or entry explains it. No manual categorising."
        actions={(
          <div className="flex gap-2">
            <ButtonLink href={`${BOOKS}/wallet-ledger`}>Wallets</ButtonLink>
            <ButtonLink href={`${BOOKS}/banking/rules`}>Rules</ButtonLink>
            {can(user, BOOKS_PERMISSION, "edit") && <RunBankingButton />}
          </div>
        )}
      />
      {!result.ok ? <Notice tone="warning">{result.message}</Notice> : (
        <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          <div className="space-y-4">
            <Card className="overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-[#ebeaf2] px-5 py-3">
                <h3 className="text-[15px] font-medium text-ink">Active Accounts</h3>
                <span className="text-xs text-ink-soft">Total in books {`₹${money(banks.reduce((s, a) => s + a.bookBalance, 0))}`}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead className="border-b border-[#ebeaf2] bg-[#f9f9fb]">
                    <tr>
                      {["Account Details", "Uncategorized", "Amount in Bank", "Amount in Books"].map((h, i) => (
                        <th key={h} className={`px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6c718a] whitespace-nowrap ${i === 0 ? "text-left" : "text-right"}`}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {banks.map((a) => (
                      <tr key={a.code} className="border-b border-[#f0f0f4] hover:bg-[#f7f9fc]">
                        <td className="px-5 py-3">
                          <Link href={`${BOOKS}/banking/${a.code}`} className="text-[#408dfb] hover:underline">{a.name}</Link>
                          <div className="text-xs text-ink-soft">{a.code}{a.lastStatementDate ? ` · statement up to ${formatDate(a.lastStatementDate)}` : " · no statement imported yet"}</div>
                        </td>
                        <td className="px-5 py-3 text-right">
                          {a.suspense > 0
                            ? <Link href={`${BOOKS}/banking/${a.code}`} className="text-[#d6475d] hover:underline">{a.suspense} Transactions</Link>
                            : <span className="text-ink-soft">—</span>}
                        </td>
                        <td className="px-5 py-3 text-right tabular-nums">{a.statementBalance !== null ? `₹${money(a.statementBalance)}` : <span className="text-ink-soft">—</span>}</td>
                        <td className="px-5 py-3 text-right tabular-nums">₹{money(a.bookBalance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
            <Card className="px-5 py-4">
              <h3 className="mb-2 text-sm font-semibold text-ink">Automatic entries</h3>
              <ul className="space-y-2 text-sm">
                {AUTO.map((x) => (
                  <li key={x.source} className="flex flex-wrap justify-between gap-2 border-b border-line pb-2 last:border-0">
                    <div><span className="font-medium">{x.label}</span><p className="text-xs text-ink-muted">{x.how}</p></div>
                    <Link href={`${BOOKS}/journals?source=${x.source}`} className="text-xs text-[#408dfb] hover:underline">See entries →</Link>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-ink-muted">These run every 30 minutes with the order rules, and at once with &quot;Run matching now&quot; or a statement import.</p>
            </Card>
          </div>
          {can(user, BOOKS_PERMISSION, "add") && (
            <Card className="h-fit px-5 py-4">
              <h3 className="mb-3 text-sm font-semibold text-ink">Import bank statement</h3>
              <UploadStatement accounts={accounts} accountCode="1101" />
            </Card>
          )}
        </div>
      )}
    </>
  );
}
