import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getItems } from "@/lib/services/admin/finance-books";
import { LinkTabs, Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/form";
import { Button, ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { Amount, BOOKS, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "Items" };

const FILTERS = [
  { value: "active", label: "Active" },
  { value: "sales", label: "Sales" },
  { value: "purchases", label: "Purchases" },
  { value: "inactive", label: "Inactive" },
  { value: "all", label: "All" },
];
const TAX = { taxable: null, exempt: "Exempt", nil: "Nil rated", non_gst: "Non-GST" };

export default async function ItemsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Items" /><PermissionDenied module="Accounts" /></>);
  const params = await searchParams;
  const filter = FILTERS.some((f) => f.value === params.filter) ? params.filter : "active";
  const result = await getItems({ ...params, filter }, user);
  const items = result.ok ? result.data ?? [] : [];
  const canAdd = can(user, BOOKS_PERMISSION, "add");
  const q = typeof params.q === "string" ? params.q : "";

  return (
    <>
      <PageHeader
        title="Items"
        description="Goods and services we sell or buy. Each item books to its sales and purchase account."
        actions={canAdd ? <ButtonLink href={`${BOOKS}/items/new`} variant="primary">+ New</ButtonLink> : null}
      />
      <LinkTabs
        tabs={FILTERS.map((f) => ({ value: f.value, label: f.label, href: `${BOOKS}/items?filter=${f.value}${q ? `&q=${encodeURIComponent(q)}` : ""}` }))}
        active={filter}
      />
      {!result.ok ? (
        <Notice tone="warning">{result.message}</Notice>
      ) : (
        <Card>
          <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
            <input type="hidden" name="filter" value={filter} />
            <Input name="q" defaultValue={q} placeholder="Search name, HSN / SAC, description" className="w-72" />
            <Button type="submit" size="sm">Search</Button>
            <span className="ml-auto text-xs text-ink-muted">{items.length} item{items.length === 1 ? "" : "s"}</span>
          </form>
          <BooksTable>
            <thead>
              <tr>
                <th className={th}>Name</th>
                <th className={th}>Purchase description</th>
                <th className={thR}>Purchase rate</th>
                <th className={th}>Description</th>
                <th className={thR}>Rate</th>
                <th className={th}>HSN / SAC</th>
                <th className={th}>Usage unit</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr><td className={cn(td, "py-8 text-center text-ink-muted")} colSpan={7}>No items here yet.</td></tr>
              )}
              {items.map((it) => (
                <tr key={it.id} className={cn(!it.isActive && "opacity-55")}>
                  <td className={td}>
                    <Link href={`${BOOKS}/items/${it.id}`} className="font-medium text-brand-700 hover:underline">{it.name}</Link>
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      <Badge tone="neutral">{it.type === "goods" ? "Goods" : "Service"}</Badge>
                      {it.taxPreference === "taxable" ? <Badge tone="info">GST {it.gstRate}%</Badge> : <Badge tone="warning">{TAX[it.taxPreference]}</Badge>}
                      {!it.isActive && <Badge tone="neutral">Inactive</Badge>}
                    </div>
                  </td>
                  <td className={cn(td, "max-w-xs text-xs text-ink-soft")}>{it.purchaseDescription ?? ""}</td>
                  <td className={tdR}>{it.purchasable ? <Amount value={it.costPrice} /> : ""}</td>
                  <td className={cn(td, "max-w-xs text-xs text-ink-soft")}>{it.salesDescription ?? ""}</td>
                  <td className={tdR}>{it.sellable ? <Amount value={it.sellingPrice} /> : ""}</td>
                  <td className={cn(td, "tabular")}>{it.hsnSac ?? ""}</td>
                  <td className={td}>{it.unit ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </BooksTable>
        </Card>
      )}
    </>
  );
}
