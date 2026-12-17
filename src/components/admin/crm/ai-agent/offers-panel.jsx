"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Switch } from "@/components/ui/form";
import { Notice } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { formatINR } from "@/lib/format";
import { OFFER_TYPES, offerSummary } from "@/lib/content/admin/ai-agent";
import { aiCatalogSearchAction, aiOfferActiveAction, aiOfferSaveAction } from "@/lib/actions/admin/ai-agent";
import { when } from "./format";

const th = "px-3 py-2 text-left text-xs font-medium whitespace-nowrap text-ink-muted";
const td = "px-3 py-2.5 align-top";

/** Live CRM prices: exactly what the agent is told during a call. */
export function AiPriceCheck({ canManage, onUse }) {
  const [q, setQ] = useState("");
  const [state, setState] = useState({ busy: false, items: null, error: null });

  const search = async (e) => {
    e.preventDefault();
    setState({ busy: true, items: null, error: null });
    const result = await aiCatalogSearchAction(q);
    setState({ busy: false, items: result.ok ? (result.data?.items ?? []) : null, error: result.ok ? null : result.message });
  };

  return (
    <div className="border-b border-line">
      <form onSubmit={search} className="flex flex-wrap items-end gap-3 px-4 py-3">
        <Field label="Price check" hint="Live from the CRM, GST included — the same price the agent says." className="w-72">
          {({ id, describedBy }) => <Input id={id} aria-describedby={describedBy} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Product name or SKU, e.g. DAP" maxLength={80} />}
        </Field>
        <Button type="submit" variant="secondary" loading={state.busy}>
          {!state.busy && <Search className="size-4" aria-hidden />} Check
        </Button>
      </form>
      {state.error && (
        <Notice tone="danger" className="mx-4 mb-3">
          {state.error}
        </Notice>
      )}
      {state.items && !state.items.length && <p className="px-4 pb-3 text-sm text-ink-muted">No active product matches. The agent would say the team will confirm.</p>}
      {state.items?.length > 0 && (
        <div className="overflow-x-auto px-4 pb-3">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="border-b border-line">
              <tr>
                <th className={th}>Product</th>
                <th className={th}>Pack</th>
                <th className={th}>Price</th>
                <th className={th}>MRP</th>
                <th className={th}>Stock</th>
                <th className={th}>Category</th>
                {canManage && <th className={th} />}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {state.items.map((i) => (
                <tr key={i.ref}>
                  <td className={td}>
                    <span className="block font-medium text-ink">{i.name}</span>
                    <span className="block text-xs text-ink-muted">{i.ref}</span>
                  </td>
                  <td className={td}>{i.pack || "—"}</td>
                  <td className={`${td} font-semibold tabular`}>{formatINR(i.price)}</td>
                  <td className={`${td} tabular text-ink-muted`}>{i.mrp ? formatINR(i.mrp) : "—"}</td>
                  <td className={td}>{i.stock > 0 ? <Badge tone="success">In stock</Badge> : <Badge tone="danger">Out of stock</Badge>}</td>
                  <td className={td}>{i.category || "—"}</td>
                  {canManage && (
                    <td className={`${td} text-right`}>
                      <Button size="xs" variant="secondary" onClick={() => onUse(i)}>
                        <Plus className="size-3.5" aria-hidden /> Offer
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function scopeOf(o) {
  if (o.sku) return "sku";
  if (o.product_ref) return "product";
  if (o.category) return "category";
  return "all";
}

function appliesTo(o) {
  const s = scopeOf(o);
  if (s === "sku") return `Pack ${o.sku}`;
  if (s === "product") return `Product ${o.product_ref} (all packs)`;
  if (s === "category") return `Category: ${o.category}`;
  return "All products";
}

export function AiOffersPanel({ offers, enabled, canManage }) {
  const router = useRouter();
  const { notify } = useToast();
  const [editing, setEditing] = useState(null); // offer, or { new: true, ...prefill }
  const [busyId, setBusyId] = useState(null);

  const toggle = async (o, on) => {
    setBusyId(o.id);
    const result = await aiOfferActiveAction(o.id, on);
    setBusyId(null);
    if (!result.ok) return notify({ tone: "error", message: result.message });
    notify(on ? "Offer switched on." : "Offer switched off.");
    router.refresh();
  };

  const prefillFrom = (item) =>
    setEditing({ new: true, scope: item.sku ? "sku" : "product", productRef: item.product_id, sku: item.sku ?? "", category: item.category ?? "", listPrice: item.price, itemName: `${item.name}${item.pack ? ` (${item.pack})` : ""}` });

  return (
    <>
      {!enabled && (
        <Notice tone="warning" className="mx-4 mt-3">
          Offers are switched OFF for all calls (Settings → &quot;Agent may give approved offers&quot;). The agent holds the list price and offers nothing.
        </Notice>
      )}
      <AiPriceCheck canManage={canManage} onUse={prefillFrom} />
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3">
        <p className="max-w-3xl text-sm text-ink-muted">
          Steps are given one at a time, only after a price objection, and never below the floor price. The most specific match wins: pack, then product, then category, then all products. Any change switches an offer off until it is switched on again.
        </p>
        {canManage && (
          <Button size="sm" variant="primary" onClick={() => setEditing({ new: true, scope: "product" })}>
            <Plus className="size-4" aria-hidden /> New offer step
          </Button>
        )}
      </div>
      {!offers.length ? (
        <EmptyState title="No offers yet" description="Without offers the agent never gives a discount." />
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[60rem] text-sm">
            <thead className="border-b border-line bg-surface-muted">
              <tr>
                <th className={th}>Applies to</th>
                <th className={th}>Step</th>
                <th className={th}>Offer</th>
                <th className={th}>Floor price</th>
                <th className={th}>What the agent may say</th>
                <th className={th}>Valid</th>
                <th className={th}>Status</th>
                {canManage && <th className={th} />}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {offers.map((o) => (
                <tr key={o.id} className={o.is_active ? "" : "text-ink-muted"}>
                  <td className={td}>{appliesTo(o)}</td>
                  <td className={`${td} tabular`}>{o.ladder_level}</td>
                  <td className={td}>
                    {offerSummary(o)}
                    {Number(o.min_qty) > 1 && <span className="block text-xs text-ink-muted">from {o.min_qty} units</span>}
                  </td>
                  <td className={`${td} tabular`}>{o.floor_price != null ? formatINR(o.floor_price) : "—"}</td>
                  <td className={td}>
                    <span className="line-clamp-2 block max-w-xs" title={o.description}>
                      {o.description}
                    </span>
                  </td>
                  <td className={`${td} whitespace-nowrap text-xs`}>{o.valid_from || o.valid_to ? `${o.valid_from ?? "…"} → ${o.valid_to ?? "…"}` : "Always"}</td>
                  <td className={td}>
                    {canManage ? (
                      <Switch checked={Boolean(o.is_active)} disabled={busyId === o.id} onChange={(on) => toggle(o, on)} label={o.is_active ? "On" : "Off"} />
                    ) : o.is_active ? (
                      <Badge tone="success" dot>On</Badge>
                    ) : (
                      <Badge tone="neutral">Off</Badge>
                    )}
                    {o.is_active && o.approved_at ? <span className="mt-1 block text-xs text-ink-muted">since {when(o.approved_at)}</span> : null}
                  </td>
                  {canManage && (
                    <td className={`${td} text-right`}>
                      <Button size="xs" variant="ghost" onClick={() => setEditing(o)} aria-label={`Edit offer ${o.id}`}>
                        <Pencil className="size-3.5" aria-hidden /> Edit
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <OfferDialog
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            notify(message);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

const SCOPES = [
  { value: "sku", label: "One pack size (SKU)" },
  { value: "product", label: "One product (all packs)" },
  { value: "category", label: "A category" },
  { value: "all", label: "All products" },
];

function OfferDialog({ initial, onClose, onSaved }) {
  const isNew = Boolean(initial.new);
  const [form, setForm] = useState(() => ({
    scope: isNew ? initial.scope : scopeOf(initial),
    productRef: initial.productRef ?? initial.product_ref ?? "",
    sku: initial.sku ?? "",
    category: initial.category ?? "",
    ladderLevel: String(initial.ladder_level ?? 1),
    offerType: initial.offer_type ?? "free_delivery",
    value: initial.value != null && Number(initial.value) ? String(Number(initial.value)) : "",
    minQty: String(initial.min_qty ?? 1),
    floorPrice: initial.floor_price != null ? String(Number(initial.floor_price)) : "",
    description: initial.description ?? "",
    validFrom: initial.valid_from ? String(initial.valid_from).slice(0, 10) : "",
    validTo: initial.valid_to ? String(initial.valid_to).slice(0, 10) : "",
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const discount = ["percent", "flat", "bulk_percent"].includes(form.offerType);
  const list = Number(initial.listPrice) || null;
  const preview =
    list && discount && Number(form.value) > 0
      ? Math.max(Number(form.floorPrice) || 0, form.offerType === "flat" ? list - Number(form.value) : list * (1 - Number(form.value) / 100))
      : null;

  const save = async () => {
    setBusy(true);
    setError(null);
    const result = await aiOfferSaveAction(isNew ? null : initial.id, form);
    setBusy(false);
    if (!result.ok) return setError(result.message);
    onSaved(isNew ? "Offer step saved. It is OFF until you switch it on." : "Offer changed and switched OFF. Switch it on again when ready.");
  };

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={isNew ? "New offer step" : `Edit offer step ${initial.ladder_level}`}
      description={initial.itemName ? `For ${initial.itemName} — list price ${formatINR(list)}` : "The agent offers one step at a time, only after a price objection."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save} loading={busy}>
            Save (stays off)
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Applies to" required>
          {({ id }) => <Select id={id} value={form.scope} onChange={set("scope")} options={SCOPES} />}
        </Field>
        {(form.scope === "product" || form.scope === "sku") && (
          <Field label="Product id" required hint="product_unique_id from the price check">
            {({ id, describedBy }) => <Input id={id} aria-describedby={describedBy} value={form.productRef} onChange={set("productRef")} maxLength={64} />}
          </Field>
        )}
        {form.scope === "sku" && (
          <Field label="Pack SKU" required>
            {({ id }) => <Input id={id} value={form.sku} onChange={set("sku")} maxLength={100} />}
          </Field>
        )}
        {form.scope === "category" && (
          <Field label="Category name" required hint="As shown in the price check">
            {({ id, describedBy }) => <Input id={id} aria-describedby={describedBy} value={form.category} onChange={set("category")} maxLength={120} />}
          </Field>
        )}
        <Field label="Step" required hint="1 = first concession, 2 = next, …">
          {({ id, describedBy }) => <Select id={id} aria-describedby={describedBy} value={form.ladderLevel} onChange={set("ladderLevel")} options={["1", "2", "3", "4", "5"]} />}
        </Field>
        <Field label="Kind of offer" required>
          {({ id }) => <Select id={id} value={form.offerType} onChange={set("offerType")} options={OFFER_TYPES} />}
        </Field>
        {discount && (
          <Field label={form.offerType === "flat" ? "Discount per unit (₹)" : "Discount (%)"} required hint={form.offerType === "flat" ? undefined : "At most 50%"}>
            {({ id, describedBy }) => <Input id={id} aria-describedby={describedBy} type="number" min="0" step="0.01" value={form.value} onChange={set("value")} />}
          </Field>
        )}
        {discount && (
          <Field label="Floor price per unit (₹)" required hint="The agent never goes below this, whatever the discount.">
            {({ id, describedBy }) => <Input id={id} aria-describedby={describedBy} type="number" min="0" step="0.01" value={form.floorPrice} onChange={set("floorPrice")} />}
          </Field>
        )}
        <Field label="Minimum quantity" hint="Units / bags; e.g. 10 for a bulk rate">
          {({ id, describedBy }) => <Input id={id} aria-describedby={describedBy} type="number" min="1" step="1" value={form.minQty} onChange={set("minQty")} />}
        </Field>
        <Field label="Valid from">
          {({ id }) => <Input id={id} type="date" value={form.validFrom} onChange={set("validFrom")} />}
        </Field>
        <Field label="Valid to">
          {({ id }) => <Input id={id} type="date" value={form.validTo} onChange={set("validTo")} />}
        </Field>
        <Field label="What the agent may say" required className="sm:col-span-2" hint="Short, true, in the customer's language. The agent says it in its own words.">
          {({ id, describedBy }) => <Input id={id} aria-describedby={describedBy} value={form.description} onChange={set("description")} maxLength={255} placeholder="e.g. आपके लिए डिलीवरी फ्री कर देते हैं" />}
        </Field>
      </div>
      {preview != null && (
        <p className="mt-3 text-sm text-ink-soft">
          Price with this step: <span className="font-semibold text-ink">{formatINR(Math.min(preview, list))}</span> per unit (list {formatINR(list)}).
        </p>
      )}
      {error && (
        <Notice tone="danger" className="mt-3">
          {error}
        </Notice>
      )}
    </Dialog>
  );
}
