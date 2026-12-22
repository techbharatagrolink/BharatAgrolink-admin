import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { CREDIT_FILTERS, getVendorCredits } from "@/lib/services/admin/finance-purchases";
import { LinkTabs, Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { Button, ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { listHref, Pager, PURCHASES, rupee, StatusBadge } from "@/components/admin/finance/purchases/purchase-parts";

export const metadata = { title: "Vendor Credits" };

const LABEL = { all: "All", open: "Open", closed: "Closed", void: "Void" };

export default async function VendorCreditsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Vendor Credits" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const status = CREDIT_FILTERS.includes(sp.status) ? sp.status : "all";
  const result = await getVendorCredits({ ...sp, status }, user);
  const d = result.ok ? result.data : null;
  const base = `${PURCHASES}/vendor-credits`;
  const keep = { status, q: sp.q };

  return (
    <>
      <PageHeader
        title="Vendor Credits"
        description="A provider's credit note (goods returned, rate cut, excess billed). It lowers what we owe; set it against their bills."
        actions={can(user, BOOKS_PERMISSION, "add") && <ButtonLink href={`${base}/new`} variant="primary">+ New</ButtonLink>}
      />
      <LinkTabs tabs={CREDIT_FILTERS.map((s) => ({ value: s, label: LABEL[s], href: listHref(base, { ...keep, status: s }) }))} active={status} />
      <Card>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <input type="hidden" name="status" value={status} />
          <Input name="q" defaultValue={sp.q ?? ""} placeholder="Credit note#, provider" className="w-64" />
          <Button type="submit" size="sm">Search</Button>
          {d && <span className="ml-auto text-xs text-ink-muted">{d.total} credit{d.total === 1 ? "" : "s"} · unused {rupee(d.openBalance)}</span>}
        </form>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <BooksTable>
              <thead>
                <tr>
                  <th className={th}>Date</th><th className={th}>Credit Note#</th><th className={th}>Provider</th><th className={th}>Against bill</th>
                  <th className={th}>Status</th><th className={thR}>Amount</th><th className={thR}>Balance</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.length === 0 && <tr><td colSpan={7} className={cn(td, "py-8 text-center text-ink-muted")}>No vendor credits here.</td></tr>}
                {d.rows.map((c) => (
                  <tr key={c.id} className={cn(c.status === "void" && "opacity-55")}>
                    <td className={td}>{formatDate(c.date)}</td>
                    <td className={td}><Link href={`${base}/${c.id}`} className="text-[#408dfb] hover:underline">{c.creditNo}</Link></td>
                    <td className={td}><Link href={`${PURCHASES}/vendors/${c.vendorId}`} className="hover:underline">{c.vendorName}</Link></td>
                    <td className={td}>{c.billId ? <Link href={`${PURCHASES}/bills/${c.billId}`} className="hover:underline">{c.billNo}</Link> : ""}</td>
                    <td className={td}><StatusBadge status={c.status} /></td>
                    <td className={tdR}><Amount value={c.total} /></td>
                    <td className={tdR}><Amount value={c.status === "void" ? 0 : c.balance} /></td>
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
