import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getItem, getItemHistory } from "@/lib/services/admin/finance-books";
import { LinkTabs, Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatDateTime } from "@/lib/format";
import { BOOKS, BOOKS_PERMISSION, money } from "@/components/admin/finance/books/books-parts";
import { ItemActions } from "@/components/admin/finance/books/item-actions";

export const metadata = { title: "Item" };

const TAX = { taxable: "Taxable", non_taxable: "Non-Taxable", out_of_scope: "Out of Scope", non_gst: "Non-GST Supply" };
const ACTION = { create: "Item created", import: "Item imported", update: "Item updated", deactivate: "Marked as inactive", activate: "Marked as active" };
const LABEL = {
  name: "Name", type: "Type", unit: "Unit", hsnSac: "HSN / SAC", taxPreference: "Tax preference", exemptionReason: "Exemption reason",
  gstRate: "Intra-state GST %", interGstRate: "Inter-state IGST %", sellable: "Sellable", sellingPrice: "Selling price",
  salesDescription: "Sales description", purchasable: "Purchasable", costPrice: "Cost price", purchaseDescription: "Purchase description",
  preferredVendor: "Preferred vendor", isActive: "Active",
};

function itemTypeLabel(it) {
  const use = it.sellable && it.purchasable ? "Sales and Purchase Items" : it.sellable ? "Sales Items" : "Purchase Items";
  return `${use} (${it.type === "goods" ? "Goods" : "Service"})`;
}

function show(v) {
  if (v && typeof v === "object") return v.code ? `${v.code} ${v.name ?? ""}` : JSON.stringify(v);
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return v === null || v === undefined || v === "" ? "—" : String(v);
}

/** Fields that changed between two item snapshots. */
function changes(before, after) {
  if (!before || !after) return [];
  const keys = [...Object.keys(LABEL), "salesAccount", "purchaseAccount"];
  return keys.filter((k) => show(before[k]) !== show(after[k])).map((k) => ({ k, label: LABEL[k] ?? (k === "salesAccount" ? "Sales account" : "Purchase account"), from: show(before[k]), to: show(after[k]) }));
}

function Line({ label, children }) {
  return (
    <div className="grid grid-cols-[180px_1fr] gap-4 py-1.5 text-sm">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  );
}

export default async function ItemPage({ params, searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Item" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  const sp = await searchParams;
  const tab = ["overview", "transactions", "history"].includes(sp.tab) ? sp.tab : "overview";
  const [item, history] = await Promise.all([getItem(id, user), tab === "history" ? getItemHistory(id, user) : Promise.resolve(null)]);
  if (!item.ok) return (<><PageHeader title="Item" /><Notice tone="warning">{item.message}</Notice></>);
  const it = item.data;
  const href = (t) => `${BOOKS}/items/${it.id}${t === "overview" ? "" : `?tab=${t}`}`;
  const codeLabel = it.type === "goods" ? "HSN Code" : "SAC";

  return (
    <>
      <div className="mb-2 text-sm"><Link href={`${BOOKS}/items`} className="text-[#408dfb] hover:underline">← All Items</Link></div>
      <PageHeader
        title={it.name}
        meta={<>{it.sellable && it.sellingPrice != null && <Badge tone="info">₹{money(it.sellingPrice)}</Badge>}{!it.isActive && <Badge tone="neutral">Inactive</Badge>}</>}
        actions={(
          <ItemActions
            item={it}
            canAdd={can(user, BOOKS_PERMISSION, "add")}
            canEdit={can(user, BOOKS_PERMISSION, "edit")}
            canDelete={can(user, BOOKS_PERMISSION, "delete")}
          />
        )}
      />
      <LinkTabs tabs={["overview", "transactions", "history"].map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1), href: href(t) }))} active={tab} />

      {tab === "overview" && (
        <Card className="px-5 py-4">
          <dl>
            <Line label="Item Type">{itemTypeLabel(it)}</Line>
            <Line label={codeLabel}>{it.hsnSac ?? "—"}</Line>
            <Line label="Unit">{it.unit ?? "—"}</Line>
            <Line label="Created Source">{it.createdSource === "system" ? "System (used by automatic entries)" : "User"}{it.createdBy ? ` · ${it.createdBy}` : ""}</Line>
            <Line label="Tax Preference">{TAX[it.taxPreference] ?? it.taxPreference}</Line>
            {it.taxPreference === "non_taxable" && <Line label="Exemption Reason">{it.exemptionReason ?? "—"}</Line>}
            {it.taxPreference === "taxable" && (
              <>
                <Line label="Intra State Tax Rate">GST{it.gstRate} ({it.gstRate} %)</Line>
                <Line label="Inter State Tax Rate">IGST{it.interGstRate} ({it.interGstRate} %)</Line>
              </>
            )}
          </dl>
          {it.sellable && (
            <>
              <h3 className="mt-5 text-base font-semibold text-ink">Sales Information</h3>
              <dl className="mt-1">
                <Line label="Selling Price">{it.sellingPrice == null ? "—" : `₹${money(it.sellingPrice)}`}</Line>
                <Line label="Sales Account">{it.salesAccount ? `${it.salesAccount.code} · ${it.salesAccount.name}` : "—"}</Line>
                <Line label="Description">{it.salesDescription ?? "—"}</Line>
              </dl>
            </>
          )}
          {it.purchasable && (
            <>
              <h3 className="mt-5 text-base font-semibold text-ink">Purchase Information</h3>
              <dl className="mt-1">
                <Line label="Cost Price">{it.costPrice == null ? "—" : `₹${money(it.costPrice)}`}</Line>
                <Line label="Purchase Account">{it.purchaseAccount ? `${it.purchaseAccount.code} · ${it.purchaseAccount.name}` : "—"}</Line>
                <Line label="Description">{it.purchaseDescription ?? "—"}</Line>
                <Line label="Preferred Vendor">{it.preferredVendor ?? "—"}</Line>
              </dl>
            </>
          )}
        </Card>
      )}

      {tab === "transactions" && (
        <Card>
          <EmptyState
            title="No transactions yet"
            description="Sales invoices, bills and expenses that use this item will be listed here once the Sales and Purchases modules are built."
          />
        </Card>
      )}

      {tab === "history" && (
        <Card className="px-5 py-4">
          {!history?.ok ? <Notice tone="warning">{history?.message}</Notice> : !history.data?.length ? (
            <p className="text-sm text-ink-muted">No changes recorded.</p>
          ) : (
            <ol className="space-y-4">
              {history.data.map((h) => (
                <li key={h.id} className="border-l-2 border-line pl-4">
                  <p className="text-xs text-ink-muted">{formatDateTime(h.at)} · {h.admin?.name ?? "System"}</p>
                  <p className="text-sm font-medium text-ink">{ACTION[h.action] ?? h.action}{h.reason ? ` — ${h.reason}` : ""}</p>
                  {h.action === "update" && (
                    <ul className="mt-1 space-y-0.5 text-xs text-ink-soft">
                      {changes(h.before, h.after).map((c) => <li key={c.k}>{c.label}: {c.from} → {c.to}</li>)}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}
    </>
  );
}
