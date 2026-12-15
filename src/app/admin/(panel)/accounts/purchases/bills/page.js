import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { BILL_FILTERS, getBills } from "@/lib/services/admin/finance-purchases";
import { LinkTabs, Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { Button, ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { listHref, Pager, PURCHASES, rupee, StatusBadge } from "@/components/admin/finance/purchases/purchase-parts";

export const metadata = { title: "Bills" };

const LABEL = { all: "All", unpaid: "Unpaid", overdue: "Overdue", open: "Open", partially_paid: "Partially Paid", paid: "Paid", void: "Void" };

export default async function BillsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Bills" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const status = BILL_FILTERS.includes(sp.status) ? sp.status : "all";
  const result = await getBills({ ...sp, status }, user);
  const d = result.ok ? result.data : null;
  const base = `${PURCHASES}/bills`;
  const keep = { status, q: sp.q, vendorId: sp.vendorId };

  return (
    <>
      <PageHeader
        title="Bills"
        description="Vendor bills we pay later. A bill books the cost and the payable; Payments Made settle it."
        actions={(
          <div className="flex gap-2">
            <ButtonLink href="/admin/accounts/reports/ap-aging">AP Aging</ButtonLink>
            {can(user, BOOKS_PERMISSION, "add") && <ButtonLink href={`${base}/new`} variant="primary">+ New</ButtonLink>}
          </div>
        )}
      />
      <LinkTabs tabs={BILL_FILTERS.map((s) => ({ value: s, label: LABEL[s], href: listHref(base, { ...keep, status: s }) }))} active={status} />
      <Card>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <input type="hidden" name="status" value={status} />
          <Input name="q" defaultValue={sp.q ?? ""} placeholder="Bill#, order#, vendor" className="w-64" />
          <Button type="submit" size="sm">Search</Button>
          {d && <span className="ml-auto text-xs text-ink-muted">{d.total} bill{d.total === 1 ? "" : "s"} · balance due {rupee(d.balanceDue)}</span>}
        </form>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <BooksTable>
              <thead>
                <tr>
                  <th className={th}>Date</th><th className={th}>Bill#</th><th className={th}>Reference#</th><th className={th}>Vendor</th>
                  <th className={th}>Status</th><th className={th}>Due date</th><th className={thR}>Amount</th><th className={thR}>Balance due</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.length === 0 && <tr><td colSpan={8} className={cn(td, "py-8 text-center text-ink-muted")}>No bills here.</td></tr>}
                {d.rows.map((b) => (
                  <tr key={b.id} className={cn(b.status === "void" && "opacity-55")}>
                    <td className={td}>{formatDate(b.billDate)}</td>
                    <td className={td}><Link href={`${base}/${b.id}`} className="font-medium text-brand-700 hover:underline">{b.billNo}</Link></td>
                    <td className={td}>{b.orderNo ?? ""}</td>
                    <td className={td}><Link href={`${PURCHASES}/vendors/${b.vendorId}`} className="hover:underline">{b.vendorName}</Link></td>
                    <td className={td}><StatusBadge status={b.status} dueDate={b.dueDate} /></td>
                    <td className={td}>{formatDate(b.dueDate)}</td>
                    <td className={tdR}><Amount value={b.payable} /></td>
                    <td className={tdR}><Amount value={b.status === "void" ? 0 : b.balanceDue} /></td>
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
