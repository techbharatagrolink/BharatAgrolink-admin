"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { saveItemAction } from "@/lib/actions/admin/finance-books";

const UNITS = ["nos", "pcs", "kg", "g", "ltr", "ml", "box", "bag", "pkt", "set", "month", "hrs"].map((u) => ({ value: u, label: u }));
const TAX_PREFERENCES = [
  { value: "taxable", label: "Taxable" },
  { value: "exempt", label: "Exempt" },
  { value: "nil", label: "Nil rated" },
  { value: "non_gst", label: "Non-GST supply" },
];
const GST_RATES = [0, 0.25, 3, 5, 12, 18, 28, 40].map((r) => ({ value: String(r), label: `GST ${r}%` }));

const blank = {
  name: "", type: "service", unit: "", hsnSac: "", taxPreference: "taxable", gstRate: "18",
  sellable: true, sellingPrice: "", salesAccountCode: "", salesDescription: "",
  purchasable: false, costPrice: "", purchaseAccountCode: "", purchaseDescription: "",
};

function fromItem(item) {
  if (!item) return blank;
  return {
    name: item.name, type: item.type, unit: item.unit ?? "", hsnSac: item.hsnSac ?? "", taxPreference: item.taxPreference,
    gstRate: String(item.gstRate), sellable: item.sellable, sellingPrice: item.sellingPrice ?? "",
    salesAccountCode: item.salesAccount?.code ?? "", salesDescription: item.salesDescription ?? "",
    purchasable: item.purchasable, costPrice: item.costPrice ?? "", purchaseAccountCode: item.purchaseAccount?.code ?? "",
    purchaseDescription: item.purchaseDescription ?? "",
  };
}

/** One label / field row, label on the left like the rest of the Accounts forms. */
function Row({ label, required, error, hint, children }) {
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-[180px_minmax(0,420px)] sm:items-start sm:gap-4">
      <span className={cn("pt-2 text-sm", required ? "text-danger-ink" : "text-ink")}>{label}{required ? "*" : ""}</span>
      <div>
        {children}
        {hint && !error && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
        {error && <p className="mt-1 text-xs text-danger-ink">{error}</p>}
      </div>
    </div>
  );
}

function Rupee({ value, onChange, disabled }) {
  return (
    <div className="flex">
      <span className="inline-flex items-center rounded-l-md border border-r-0 border-line bg-surface px-3 text-xs text-ink-muted">INR</span>
      <Input type="number" min="0" step="0.01" value={value} onChange={onChange} disabled={disabled} className="rounded-l-none" />
    </div>
  );
}

/**
 * New / edit item: name, type, unit, HSN / SAC, tax preference and GST rate; sales information (selling price,
 * income account, description) and purchase information (cost price, expense / asset account, description).
 * accounts: postable fin_accounts rows ({ code, name, accountClass }).
 */
export function ItemForm({ item, accounts, canSave }) {
  const router = useRouter();
  const { notify } = useToast();
  const [values, setValues] = useState(() => fromItem(item));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e }));

  const option = (a) => ({ value: a.code, label: `${a.code} · ${a.name}` });
  const salesAccounts = accounts.filter((a) => a.accountClass === "income").map(option);
  const purchaseAccounts = accounts.filter((a) => a.accountClass === "expense" || a.accountClass === "asset").map(option);
  const taxable = values.taxPreference === "taxable";

  const submit = (e) => {
    e.preventDefault();
    start(async () => {
      const result = await saveItemAction(item?.id ?? null, values);
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setMessage(result.message);
        return;
      }
      notify(item ? "Item saved." : "Item created.");
      router.push("/admin/accounts/items");
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit}>
      <Card className="px-5 py-3">
        <Row label="Name" required error={errors.name}>
          <Input value={values.name} onChange={set("name")} maxLength={150} autoFocus={!item} />
        </Row>
        <Row label="Type" error={errors.type}>
          <div className="flex gap-5 pt-2 text-sm">
            {["goods", "service"].map((t) => (
              <label key={t} className="inline-flex items-center gap-2">
                <input type="radio" name="type" value={t} checked={values.type === t} onChange={set("type")} />
                {t === "goods" ? "Goods" : "Service"}
              </label>
            ))}
          </div>
        </Row>
        <Row label="Unit" error={errors.unit}>
          <Select value={values.unit} onChange={set("unit")} options={UNITS} placeholder="Select or leave blank" />
        </Row>
        <Row label={values.type === "goods" ? "HSN code" : "SAC"} error={errors.hsnSac} hint="4 to 8 digits">
          <Input value={values.hsnSac} onChange={set("hsnSac")} inputMode="numeric" maxLength={8} />
        </Row>
        <Row label="Tax preference" required error={errors.taxPreference}>
          <Select value={values.taxPreference} onChange={set("taxPreference")} options={TAX_PREFERENCES} />
        </Row>
        {taxable && (
          <Row label="GST rate" required error={errors.gstRate} hint="Intra-state splits into CGST + SGST, inter-state is IGST">
            <Select value={values.gstRate} onChange={set("gstRate")} options={GST_RATES} />
          </Row>
        )}
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="px-5 py-4">
          <Checkbox label={<span className="text-base font-semibold">Sales information</span>} checked={values.sellable} onChange={set("sellable")} />
          <div className={cn("mt-2", !values.sellable && "pointer-events-none opacity-50")}>
            <Row label="Selling price" required={values.sellable} error={errors.sellingPrice}>
              <Rupee value={values.sellingPrice} onChange={set("sellingPrice")} disabled={!values.sellable} />
            </Row>
            <Row label="Account" required={values.sellable} error={errors.salesAccountCode}>
              <Select value={values.salesAccountCode} onChange={set("salesAccountCode")} options={salesAccounts} placeholder="Select an income account" disabled={!values.sellable} />
            </Row>
            <Row label="Description" error={errors.salesDescription}>
              <Textarea value={values.salesDescription} onChange={set("salesDescription")} maxLength={500} disabled={!values.sellable} />
            </Row>
          </div>
        </Card>
        <Card className="px-5 py-4">
          <Checkbox label={<span className="text-base font-semibold">Purchase information</span>} checked={values.purchasable} onChange={set("purchasable")} />
          <div className={cn("mt-2", !values.purchasable && "pointer-events-none opacity-50")}>
            <Row label="Cost price" required={values.purchasable} error={errors.costPrice}>
              <Rupee value={values.costPrice} onChange={set("costPrice")} disabled={!values.purchasable} />
            </Row>
            <Row label="Account" required={values.purchasable} error={errors.purchaseAccountCode}>
              <Select value={values.purchaseAccountCode} onChange={set("purchaseAccountCode")} options={purchaseAccounts} placeholder="Select an expense account" disabled={!values.purchasable} />
            </Row>
            <Row label="Description" error={errors.purchaseDescription}>
              <Textarea value={values.purchaseDescription} onChange={set("purchaseDescription")} maxLength={500} disabled={!values.purchasable} />
            </Row>
          </div>
        </Card>
      </div>

      {message && <p className="mt-3 text-sm text-danger-ink">{message}</p>}
      <div className="sticky bottom-0 mt-4 flex gap-2 border-t border-line bg-canvas py-3">
        {canSave && <Button type="submit" variant="primary" loading={pending}>Save</Button>}
        <ButtonLink href="/admin/accounts/items" variant="secondary">Cancel</ButtonLink>
      </div>
    </form>
  );
}
