import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getBankAccounts } from "@/lib/services/admin/finance-banking";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
            <ButtonLink href={`${BOOKS}/banking/rules`}>Rules</ButtonLink>
            {can(user, BOOKS_PERMISSION, "edit") && <RunBankingButton />}
          </div>
        )}
      />
      {!result.ok ? <Notice tone="warning">{result.message}</Notice> : (
        <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          <div className="space-y-4">
            {banks.map((a) => {
              const diff = a.statementBalance === null ? null : Math.round((a.bookBalance - a.statementBalance) * 100) / 100;
              return (
                <Card key={a.code} className="px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <Link href={`${BOOKS}/banking/${a.code}`} className="text-base font-semibold text-brand-700 hover:underline">{a.name}</Link>
                      <p className="text-xs text-ink-muted">{a.code}{a.lastStatementDate ? ` · statement up to ${formatDate(a.lastStatementDate)}` : " · no statement imported yet"}</p>
                    </div>
                    <div className="text-right text-sm">
                      <div>Books: <strong className="tabular">₹{money(a.bookBalance)}</strong></div>
                      {a.statementBalance !== null && <div>Bank statement: <strong className="tabular">₹{money(a.statementBalance)}</strong></div>}
                      {diff !== null && diff !== 0 && <div className="text-xs text-warning-ink">Difference ₹{money(diff)} (entries before the first statement line, or lines not imported yet)</div>}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <Badge tone="neutral">{a.lines} lines</Badge>
                    <Link href={`${BOOKS}/banking/${a.code}?status=matched`}><Badge tone="success">{a.matched} matched to entries</Badge></Link>
                    <Link href={`${BOOKS}/banking/${a.code}?status=categorized`}><Badge tone="info">{a.categorized} posted by rule</Badge></Link>
                    <Link href={`${BOOKS}/banking/${a.code}?status=suspense`}><Badge tone={a.suspense ? "warning" : "neutral"}>{a.suspense} in suspense</Badge></Link>
                    {a.excluded > 0 && <Link href={`${BOOKS}/banking/${a.code}?status=excluded`}><Badge tone="neutral">{a.excluded} excluded</Badge></Link>}
                  </div>
                </Card>
              );
            })}
            <Card className="px-5 py-4">
              <h3 className="mb-2 text-sm font-semibold text-ink">Automatic entries</h3>
              <ul className="space-y-2 text-sm">
                {AUTO.map((x) => (
                  <li key={x.source} className="flex flex-wrap justify-between gap-2 border-b border-line pb-2 last:border-0">
                    <div><span className="font-medium">{x.label}</span><p className="text-xs text-ink-muted">{x.how}</p></div>
                    <Link href={`${BOOKS}/journals?source=${x.source}`} className="text-xs text-brand-700 hover:underline">See entries →</Link>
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
