import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { ButtonLink } from "@/components/ui/button";
import { getCustomers } from "@/lib/services/admin/finance-sales";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { SALES } from "@/components/admin/finance/sales/sales-parts";

export const metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Customers" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const result = await getCustomers(sp, user);
  const rows = result.ok ? result.data : [];

  return (
    <>
      <PageHeader title="Customers"
        actions={can(user, BOOKS_PERMISSION, "add") && <ButtonLink href={`${SALES}/customers/new`} variant="primary">+ New</ButtonLink>}
        description="Who we bill: sellers for the Bharat Agrolink service charge and advertisers for banner ads. Filled automatically from sellers and the ads module." />
      <Card>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <Input name="q" defaultValue={sp.q ?? ""} placeholder="Name or GSTIN" className="w-64" />
          <Button type="submit" size="sm">Search</Button>
        </form>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <BooksTable>
            <thead>
              <tr>
                <th className={th}>Name</th><th className={th}>GSTIN</th><th className={th}>State</th><th className={thR}>Documents</th>
                <th className={thR}>Invoiced</th><th className={thR}>Credit notes</th><th className={thR}>Received</th><th className={thR}>Receivable</th><th className={th}>Last invoice</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={9} className={cn(td, "py-8 text-center text-ink-muted")}>No customers yet.</td></tr>}
              {rows.map((c) => (
                <tr key={c.id}>
                  <td className={td}><Link href={`${SALES}/customers/${c.id}`} className="text-[#408dfb] hover:underline">{c.name}</Link></td>
                  <td className={td}>{c.gstin ?? "—"}</td>
                  <td className={td}>{c.state ?? "—"}</td>
                  <td className={tdR}>{c.docs}</td>
                  <td className={tdR}><Amount value={c.invoiced} /></td>
                  <td className={tdR}><Amount value={c.credited} /></td>
                  <td className={tdR}><Amount value={c.received} /></td>
                  <td className={cn(tdR, "font-medium")}><Amount value={c.balance} /></td>
                  <td className={td}>{c.lastDoc ? formatDate(c.lastDoc) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </BooksTable>
        )}
      </Card>
    </>
  );
}
