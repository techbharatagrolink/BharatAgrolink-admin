import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getVouchers } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader, StatCard, StatGrid } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/form";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS, BOOKS_PERMISSION, BooksTable, InvoiceLinks, money, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "Vouchers" };

const TYPES = [
  { value: "RCV", label: "Receipt Voucher", hint: "Customer payments received" },
  { value: "RFV", label: "Refund Voucher", hint: "Money owed back on cancelled orders" },
  { value: "PV", label: "Payment Voucher", hint: "Seller payouts and provider payments" },
];

export default async function VouchersPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Vouchers" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getVouchers(params, user);
  const d = result.ok ? result.data : null;
  const pages = d ? Math.max(1, Math.ceil(d.total / d.limit)) : 1;
  const link = (over) => {
    const q = new URLSearchParams();
    for (const k of ["type", "status", "q", "from", "to"]) if (params[k]) q.set(k, String(params[k]));
    for (const [k, v] of Object.entries(over)) { if (v) q.set(k, String(v)); else q.delete(k); }
    return `${BOOKS}/vouchers${q.size ? `?${q}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Vouchers"
        description="A numbered document for every money movement: Receipt Vouchers for customer payments, Refund Vouchers for cancelled orders, Payment Vouchers for seller payouts. Made automatically from the ledger entries; every other entry prints as a Journal Voucher from its entry page."
      />
      {d && (
        <StatGrid className="mb-4">
          {TYPES.map((t) => (
            <Link key={t.value} href={link({ type: t.value, page: null })}>
              <StatCard label={t.label} value={`${formatNumber(d.byType[t.value]?.count ?? 0)} · ₹${money(d.byType[t.value]?.amount ?? 0)}`} hint={t.hint} />
            </Link>
          ))}
        </StatGrid>
      )}
      <Card>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <label className="text-xs text-ink-muted">Type
            <Select name="type" defaultValue={params.type ?? ""} className="mt-1">
              <option value="">All</option>
              {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </label>
          <label className="text-xs text-ink-muted">Status
            <Select name="status" defaultValue={params.status ?? ""} className="mt-1">
              <option value="">All</option><option value="active">Active</option><option value="cancelled">Cancelled</option>
            </Select>
          </label>
          <label className="text-xs text-ink-muted">Search<Input name="q" defaultValue={params.q ?? ""} placeholder="Voucher no, party, order, UTR" className="mt-1 w-64" /></label>
          <label className="text-xs text-ink-muted">From<Input type="date" name="from" defaultValue={params.from ?? ""} className="mt-1" /></label>
          <label className="text-xs text-ink-muted">To<Input type="date" name="to" defaultValue={params.to ?? ""} className="mt-1" /></label>
          <Button type="submit" size="sm" variant="primary">Filter</Button>
          <ButtonLink href={`${BOOKS}/vouchers`} size="sm">Clear</ButtonLink>
        </form>
        {!result.ok ? (
          <div className="p-4"><Notice tone="warning">{result.message}</Notice></div>
        ) : d.rows.length === 0 ? (
          <EmptyState title="No vouchers" description="Vouchers are numbered from the ledger entries every 30 minutes." />
        ) : (
          <>
            <BooksTable>
              <thead>
                <tr>
                  <th className={th}>Date</th><th className={th}>Voucher#</th><th className={th}>Type</th><th className={th}>Party</th>
                  <th className={th}>Order</th><th className={th}>Payment / UTR</th><th className={thR}>Amount (₹)</th><th className={th}>Entry</th><th className={th}>Document</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.map((v) => (
                  <tr key={v.id} className={cn(v.status === "cancelled" && "opacity-55")}>
                    <td className={cn(td, "whitespace-nowrap")}>{formatDate(v.date)}</td>
                    <td className={cn(td, "whitespace-nowrap font-medium")}>{v.no}{v.status === "cancelled" && <Badge tone="warning" className="ml-1">Cancelled</Badge>}</td>
                    <td className={cn(td, "text-xs")}>{v.label}</td>
                    <td className={cn(td, "text-xs")}>{v.partyName ?? "—"}</td>
                    <td className={cn(td, "text-xs")}>{v.orderId ?? "—"}</td>
                    <td className={cn(td, "text-xs")}>{v.reference ?? "—"}</td>
                    <td className={tdR}><Amount value={v.amount} /></td>
                    <td className={cn(td, "text-xs")}><Link href={`${BOOKS}/journals/${v.journalId}`} className="text-[#408dfb] hover:underline">Entry</Link></td>
                    <td className={td}><InvoiceLinks docKey={`voucher:${v.id}`} compact /></td>
                  </tr>
                ))}
              </tbody>
            </BooksTable>
            <div className="flex items-center justify-between px-4 py-3 text-xs text-ink-muted">
              <span>{formatNumber(d.total)} vouchers · page {d.page} of {pages}</span>
              <span className="flex gap-2">
                {d.page > 1 && <ButtonLink href={link({ page: d.page - 1 })} size="xs">Previous</ButtonLink>}
                {d.page < pages && <ButtonLink href={link({ page: d.page + 1 })} size="xs">Next</ButtonLink>}
              </span>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
