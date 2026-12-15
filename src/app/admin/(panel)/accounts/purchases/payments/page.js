import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getVendorPayments } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/form";
import { Button, ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { JournalLink, listHref, Pager, PURCHASES } from "@/components/admin/finance/purchases/purchase-parts";

export const metadata = { title: "Payments Made" };

export default async function PaymentsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Payments Made" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const result = await getVendorPayments(sp, user);
  const d = result.ok ? result.data : null;
  const base = `${PURCHASES}/payments`;

  return (
    <>
      <PageHeader
        title="Payments Made"
        description="Money paid to vendors. A payment settles bills; anything left over stays as an advance (unused credit)."
        actions={can(user, BOOKS_PERMISSION, "add") && <ButtonLink href={`${base}/new`} variant="primary">+ New</ButtonLink>}
      />
      <Card>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <Input name="q" defaultValue={sp.q ?? ""} placeholder="Payment#, reference, vendor" className="w-64" />
          <Button type="submit" size="sm">Search</Button>
        </form>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <BooksTable>
              <thead>
                <tr>
                  <th className={th}>Date</th><th className={th}>Payment#</th><th className={th}>Reference#</th><th className={th}>Vendor</th>
                  <th className={th}>Mode</th><th className={th}>Paid through</th><th className={th}>Entry</th><th className={thR}>Amount</th><th className={thR}>Unused</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.length === 0 && <tr><td colSpan={9} className={cn(td, "py-8 text-center text-ink-muted")}>No payments yet.</td></tr>}
                {d.rows.map((p) => (
                  <tr key={p.id} className={cn(p.status === "void" && "opacity-55")}>
                    <td className={td}>{formatDate(p.date)}</td>
                    <td className={td}>
                      <Link href={`${base}/${p.id}`} className="font-medium text-brand-700 hover:underline">{p.paymentNo}</Link>
                      {p.status === "void" && <Badge tone="neutral" className="ml-2">Void</Badge>}
                    </td>
                    <td className={td}>{p.reference ?? ""}</td>
                    <td className={td}><Link href={`${PURCHASES}/vendors/${p.vendorId}`} className="hover:underline">{p.vendorName}</Link></td>
                    <td className={td}>{p.mode ?? ""}</td>
                    <td className={td}>{p.paidThroughName ?? p.paidThroughCode}</td>
                    <td className={td}><JournalLink id={p.journalId} no={p.journalNo} /></td>
                    <td className={tdR}><Amount value={p.amount} /></td>
                    <td className={tdR}><Amount value={p.unused} /></td>
                  </tr>
                ))}
              </tbody>
            </BooksTable>
            <Pager data={d} href={(p) => listHref(base, { q: sp.q }, { page: p })} />
          </>
        )}
      </Card>
    </>
  );
}
