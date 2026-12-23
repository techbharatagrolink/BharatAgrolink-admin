import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getReceipts, RECEIPT_SOURCES } from "@/lib/services/admin/finance-sales";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { Button, ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { JournalLink, listHref, Pager } from "@/components/admin/finance/purchases/purchase-parts";
import { SALES, SOURCE_LABEL, SourceBadge } from "@/components/admin/finance/sales/sales-parts";

export const metadata = { title: "Payments Received" };

export default async function PaymentsReceivedPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Payments Received" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const result = await getReceipts(sp, user);
  const d = result.ok ? result.data : null;
  const base = `${SALES}/payments`;
  const keep = { source: sp.source, q: sp.q, from: sp.from, to: sp.to, customerId: sp.customerId };

  return (
    <>
      <PageHeader title="Payments Received"
        description="Service charges deducted from seller payouts (with the payout UTR), ad payments through Razorpay, and ad payments into HDFC. Receipts into a bank carry the UTR, so the bank statement line matches them by itself."
        actions={can(user, BOOKS_PERMISSION, "add") && <ButtonLink href={`${base}/new`} variant="primary">+ Record payment</ButtonLink>} />
      <Card>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <Select name="source" defaultValue={sp.source ?? "all"} className="w-52"
            options={RECEIPT_SOURCES.map((s) => ({ value: s, label: s === "all" ? "All" : s === "offline" ? "Ad payment (bank)" : SOURCE_LABEL[s] ?? s }))} />
          <Input name="q" defaultValue={sp.q ?? ""} placeholder="Customer or UTR" className="w-56" />
          <Input type="date" name="from" defaultValue={sp.from ?? ""} className="w-40" />
          <Input type="date" name="to" defaultValue={sp.to ?? ""} className="w-40" />
          <Button type="submit" size="sm">Filter</Button>
        </form>
        {!d ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <p className="px-4 pt-3 text-xs text-ink-muted">{d.total} payment(s) · <Amount value={d.amount} /></p>
            <BooksTable>
              <thead>
                <tr><th className={th}>Date</th><th className={th}>Customer</th><th className={th}>Invoice</th><th className={th}>How</th><th className={th}>Reference / UTR</th><th className={th}>Entry</th><th className={thR}>Amount</th></tr>
              </thead>
              <tbody>
                {d.rows.length === 0 && <tr><td colSpan={7} className={cn(td, "py-8 text-center text-ink-muted")}>No payments received.</td></tr>}
                {d.rows.map((r) => (
                  <tr key={r.id}>
                    <td className={td}><Link href={`${base}/${r.id}`} className="text-[#408dfb] hover:underline">{formatDate(r.date)}</Link></td>
                    <td className={td}><Link href={`${base}/${r.id}`} className="hover:text-[#408dfb]">{r.customer}</Link></td>
                    <td className={td}>{r.docId ? <Link href={`${SALES}/invoices/${r.docId}`} className="text-[#408dfb] hover:underline">{r.docNo ?? `#${r.docId}`}</Link> : "—"}</td>
                    <td className={td}>{r.source === "payout" ? <SourceBadge source="payout" /> : r.mode ?? ""}</td>
                    <td className={cn(td, "max-w-[260px] truncate")} title={r.reference ?? ""}>{r.reference ?? ""}</td>
                    <td className={td}>{r.depositCode ? <JournalLink id={r.journal?.id} no={r.journal?.no} /> : <span className="text-xs text-ink-muted">In the payout entry</span>}</td>
                    <td className={tdR}><Amount value={r.amount} /></td>
                  </tr>
                ))}
              </tbody>
            </BooksTable>
            <Pager data={d} href={(p) => listHref(base, keep, { page: p })} />
          </>
        )}
      </Card>
    </>
  );
}
