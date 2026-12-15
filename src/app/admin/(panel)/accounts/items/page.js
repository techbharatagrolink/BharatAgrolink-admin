import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getInvalidHsnSac, getItems, ITEM_SORTS } from "@/lib/services/admin/finance-books";
import { LinkTabs, Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/form";
import { Button, ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { Amount, BOOKS, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { ItemsToolbar } from "@/components/admin/finance/books/items-toolbar";

export const metadata = { title: "Items" };

const FILTERS = [
  { value: "active", label: "Active Items" },
  { value: "sales", label: "Sales" },
  { value: "purchases", label: "Purchases" },
  { value: "goods", label: "Goods" },
  { value: "services", label: "Services" },
  { value: "inactive", label: "Inactive" },
  { value: "all", label: "All" },
];
const TAX = { taxable: null, non_taxable: "Non-Taxable", out_of_scope: "Out of Scope", non_gst: "Non-GST" };

export default async function ItemsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Items" /><PermissionDenied module="Accounts" /></>);
  const params = await searchParams;
  const filter = FILTERS.some((f) => f.value === params.filter) ? params.filter : "active";
  const sort = ITEM_SORTS.includes(params.sort) ? params.sort : "name";
  const [result, invalid] = await Promise.all([getItems({ ...params, filter, sort }, user), getInvalidHsnSac(user)]);
  const items = result.ok ? result.data ?? [] : [];
  const canAdd = can(user, BOOKS_PERMISSION, "add");
  const q = typeof params.q === "string" ? params.q : "";
  const href = (f, s) => `${BOOKS}/items?filter=${f}${s !== "name" ? `&sort=${s}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <>
      <PageHeader
        title="Items"
        description="Goods and services we sell or buy. Each item books to its sales and purchase account."
        actions={(
          <div className="flex items-center gap-2">
            {canAdd && <ButtonLink href={`${BOOKS}/items/new`} variant="primary">+ New</ButtonLink>}
            <ItemsToolbar
              items={items}
              sort={sort}
              sortLinks={Object.fromEntries(ITEM_SORTS.map((s) => [s, href(filter, s)]))}
              invalid={invalid.ok ? invalid.data ?? [] : []}
              canAdd={canAdd}
              canEdit={can(user, BOOKS_PERMISSION, "edit")}
            />
          </div>
        )}
      />
      <LinkTabs tabs={FILTERS.map((f) => ({ value: f.value, label: f.label, href: href(f.value, sort) }))} active={filter} />
      {invalid.ok && invalid.data?.length > 0 && (
        <Notice tone="warning" className="mb-3">{invalid.data.length} item{invalid.data.length === 1 ? " has" : "s have"} an invalid HSN/SAC code. Open ⋯ → Validate HSN/SAC to fix.</Notice>
      )}
      {!result.ok ? (
        <Notice tone="warning">{result.message}</Notice>
      ) : (
        <Card>
          <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
            <input type="hidden" name="filter" value={filter} />
            {sort !== "name" && <input type="hidden" name="sort" value={sort} />}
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
                      {it.taxPreference === "taxable" ? <Badge tone="info">GST {it.gstRate}%</Badge> : <Badge tone="warning">{TAX[it.taxPreference] ?? it.taxPreference}</Badge>}
                      {it.createdSource === "system" && <Badge tone="neutral">System</Badge>}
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
