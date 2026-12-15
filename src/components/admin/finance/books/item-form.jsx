"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { addItemUnitAction, saveItemAction, searchHsnSacAction } from "@/lib/actions/admin/finance-books";

const TAX_PREFERENCES = [
  { value: "taxable", label: "Taxable" },
  { value: "non_taxable", label: "Non-Taxable" },
  { value: "out_of_scope", label: "Out of Scope" },
  { value: "non_gst", label: "Non-GST Supply" },
];
const RATES = [0, 0.1, 0.25, 1, 1.5, 3, 5, 6, 7.5, 12, 18, 28, 40];
// GST 2.0 (22 Sep 2025): 12% and 28% are gone for goods; kept for older items and for some services.
const OLD_GOODS_RATES = [12, 28];
const ORDERED = [...RATES.filter((r) => !OLD_GOODS_RATES.includes(r)), ...OLD_GOODS_RATES];
const rateOptions = (prefix) => ORDERED.map((r) => ({
  value: String(r), label: `${prefix}${r} (${r} %)${OLD_GOODS_RATES.includes(r) ? " – old for goods" : ""}`,
}));
const INTRA = rateOptions("GST");
const INTER = rateOptions("IGST");

function RateCell({ r }) {
  if (r.rates?.length) return <span title={r.rateNote ?? ""}>{r.rates.map((x) => `${x}%`).join(" / ")}</span>;
  if (r.stale) return <span className="text-warning-ink" title={r.rateNote ?? ""}><s className="text-ink-muted">{r.oldRate}%</s> check</span>;
  if (r.gstRate == null) return "—";
  return (
    <span title={r.rateNote ?? ""}>
      {r.oldRate != null && <s className="mr-1 text-ink-muted">{r.oldRate}%</s>}
      <span className={r.oldRate != null ? "font-semibold text-success-ink" : ""}>{r.gstRate}%</span>
    </span>
  );
}

const blank = {
  name: "", type: "goods", unit: "", hsnSac: "", taxPreference: "taxable", exemptionReason: "", gstRate: "18", interGstRate: "18",
  sellable: true, sellingPrice: "", salesAccountCode: "", salesDescription: "",
  purchasable: true, costPrice: "", purchaseAccountCode: "", purchaseDescription: "", preferredVendor: "",
};

function fromItem(item, clone) {
  if (!item) return blank;
  return {
    name: clone ? `${item.name} (copy)` : item.name, type: item.type, unit: item.unit ?? "", hsnSac: item.hsnSac ?? "",
    taxPreference: item.taxPreference, exemptionReason: item.exemptionReason ?? "",
    gstRate: String(item.gstRate), interGstRate: String(item.interGstRate ?? item.gstRate),
    sellable: item.sellable, sellingPrice: item.sellingPrice ?? "",
    salesAccountCode: item.salesAccount?.code ?? "", salesDescription: item.salesDescription ?? "",
    purchasable: item.purchasable, costPrice: item.costPrice ?? "", purchaseAccountCode: item.purchaseAccount?.code ?? "",
    purchaseDescription: item.purchaseDescription ?? "", preferredVendor: item.preferredVendor ?? "",
  };
}

/** One label / field row, label on the left like Zoho's item form. */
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

/** Zoho's "Find HSN Code" / "Find SAC": search by description or code; picking a row fills the code (and the GST rate). */
function HsnSearchDialog({ open, onClose, type, onPick }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState([]);
  const [note, setNote] = useState("Type at least 3 characters to search");
  const [pending, start] = useTransition();
  const timer = useRef(null);
  const label = type === "service" ? "SAC" : "HSN code";

  const search = (text) => {
    setQ(text);
    clearTimeout(timer.current);
    if (text.trim().length < 3) {
      setRows([]);
      setNote("Type at least 3 characters to search");
      return;
    }
    timer.current = setTimeout(() => start(async () => {
      const r = await searchHsnSacAction(type, text);
      setRows(r.ok ? r.data ?? [] : []);
      setNote(r.ok ? (r.data?.length ? "" : `No ${label} found for "${text}"`) : r.message);
    }), 300);
  };

  return (
    <Dialog open={open} onClose={onClose} title={type === "service" ? "Find SAC" : "Find HSN Code"} size="lg">
      <p className="mb-2 text-sm text-ink-soft">Search {label} for your item{type === "goods" ? " (from the GST rate schedule)" : ""}</p>
      <Input
        value={q}
        onChange={(e) => search(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        placeholder="Type your item's description or the code"
        autoFocus
      />
      <div className="mt-3 max-h-[55vh] overflow-auto rounded-md border border-line">
        {rows.length > 0 ? (
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface text-xs uppercase text-ink-muted">
              <tr><th className="px-3 py-2 text-left">{label}</th><th className="px-3 py-2 text-left">Description</th><th className="px-3 py-2 text-right">GST</th></tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={`${r.code}-${i}`} className="border-t border-line align-top">
                  <td className="px-3 py-2">
                    <button type="button" className="font-medium text-brand-700 hover:underline" onClick={() => { onPick(r); onClose(); }}>{r.code}</button>
                  </td>
                  <td className="px-3 py-2 text-ink-soft">
                    {r.description ?? <span className="text-ink-muted">(code in the GST HSN list)</span>}
                    {r.rateNote && <p className={`mt-0.5 text-xs ${r.stale ? "text-warning-ink" : "text-ink-muted"}`}>{r.rateNote}</p>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right"><RateCell r={r} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="px-3 py-4 text-center text-sm text-ink-muted">{pending ? "Searching…" : note}</p>
        )}
      </div>
    </Dialog>
  );
}

/** Zoho's "Configure Units": add a usage unit (code + name). */
function UnitsDialog({ open, onClose, units, onAdded }) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const add = () => start(async () => {
    const r = await addItemUnitAction(code, name);
    if (!r.ok) {
      setMessage(r.message);
      return;
    }
    setMessage("");
    onAdded(r.data, code.trim().toLowerCase());
    setCode("");
    setName("");
  });
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Configure Units"
      footer={<><Button variant="secondary" onClick={onClose}>Close</Button><Button variant="primary" loading={pending} onClick={add} disabled={!code.trim() || !name.trim()}>Add unit</Button></>}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Unit (short)" required><Input value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} placeholder="e.g. qtl" /></Field>
        <Field label="Name" required><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Quintal" /></Field>
      </div>
      {message && <p className="mt-2 text-sm text-danger-ink">{message}</p>}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {units.map((u) => <span key={u.code} className="rounded-full border border-line px-2 py-0.5 text-xs text-ink-soft">{u.code} ({u.name})</span>)}
      </div>
    </Dialog>
  );
}

/**
 * New / edit / clone item, laid out like Zoho Books: name, type, unit, HSN (goods) / SAC (services) with search,
 * tax preference (+ exemption reason), default intra / inter-state tax rates; sales information and purchase
 * information (with preferred vendor).
 * accounts: postable fin_accounts rows ({ code, name, accountClass }); units: [{ code, name }]; reasons: [string].
 */
export function ItemForm({ item, clone = false, accounts, units: initialUnits = [], reasons = [], canSave }) {
  const router = useRouter();
  const { notify } = useToast();
  const [values, setValues] = useState(() => fromItem(item, clone));
  const [units, setUnits] = useState(initialUnits);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [rateHint, setRateHint] = useState(null);
  const [hsnOpen, setHsnOpen] = useState(false);
  const [unitsOpen, setUnitsOpen] = useState(false);
  const [pending, start] = useTransition();
  const editing = Boolean(item && !clone);
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e }));

  const option = (a) => ({ value: a.code, label: `${a.code} · ${a.name}` });
  const salesAccounts = accounts.filter((a) => a.accountClass === "income").map(option);
  const purchaseAccounts = accounts.filter((a) => a.accountClass === "expense" || a.accountClass === "asset").map(option);
  const unitOptions = units.map((u) => ({ value: u.code, label: `${u.code} (${u.name})` }));
  const taxable = values.taxPreference === "taxable";
  const codeLabel = values.type === "goods" ? "HSN Code" : "SAC";

  const pickCode = (r) => {
    setRateHint(r.stale || r.rates?.length ? r.rateNote : null);
    setValues((v) => ({
      ...v,
      hsnSac: r.code,
      ...(r.gstRate != null && RATES.includes(r.gstRate) && v.taxPreference === "taxable" ? { gstRate: String(r.gstRate), interGstRate: String(r.gstRate) } : {}),
    }));
  };
  const oldRatePicked = values.type === "goods"
    && (OLD_GOODS_RATES.includes(Number(values.gstRate)) || OLD_GOODS_RATES.includes(Number(values.interGstRate)));

  const submit = (e) => {
    e.preventDefault();
    start(async () => {
      const result = await saveItemAction(editing ? item.id : null, values);
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setMessage(result.message);
        return;
      }
      notify(editing ? "Item saved." : "Item created.");
      router.push(`/admin/accounts/items/${result.data.id}`);
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit}>
      <Card className="px-5 py-3">
        <Row label="Name" required error={errors.name}>
          <Input value={values.name} onChange={set("name")} maxLength={150} autoFocus={!editing} />
        </Row>
        <Row label="Type" error={errors.type} hint="Goods carry an HSN code, services a SAC.">
          <div className="flex gap-5 pt-2 text-sm">
            {["goods", "service"].map((t) => (
              <label key={t} className="inline-flex items-center gap-2">
                <input type="radio" name="type" value={t} checked={values.type === t} onChange={set("type")} />
                {t === "goods" ? "Goods" : "Service"}
              </label>
            ))}
          </div>
        </Row>
        <Row label="Unit" error={errors.unit} hint="The unit the item is measured in.">
          <div className="flex items-center gap-2">
            <div className="flex-1"><Select value={values.unit} onChange={set("unit")} options={unitOptions} placeholder="Select or leave blank" /></div>
            <Button type="button" variant="link" size="sm" onClick={() => setUnitsOpen(true)}>Configure Units</Button>
          </div>
        </Row>
        <Row label={codeLabel} error={errors.hsnSac} hint={values.type === "goods" ? "4, 6 or 8 digits. Use the search to find it." : "6 digits starting with 99. Use the search to find it."}>
          <div className="flex items-center gap-2">
            <Input value={values.hsnSac} onChange={set("hsnSac")} inputMode="numeric" maxLength={8} placeholder="Type to add or search" />
            <Button type="button" variant="ghost" size="icon-sm" onClick={() => setHsnOpen(true)} aria-label={`Find ${codeLabel}`}><Search className="size-4" /></Button>
          </div>
        </Row>
        <Row label="Tax Preference" required error={errors.taxPreference}>
          <Select value={values.taxPreference} onChange={set("taxPreference")} options={TAX_PREFERENCES} />
        </Row>
        {values.taxPreference === "non_taxable" && (
          <Row label="Exemption Reason" required error={errors.exemptionReason} hint="Pick a reason or type a new one.">
            <Input value={values.exemptionReason} onChange={set("exemptionReason")} list="fin-exemption-reasons" maxLength={200} placeholder="Select or type to add" />
            <datalist id="fin-exemption-reasons">{reasons.map((r) => <option key={r} value={r} />)}</datalist>
          </Row>
        )}
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="px-5 py-4">
          <Checkbox label={<span className="text-base font-semibold">Sales Information</span>} checked={values.sellable} onChange={set("sellable")} />
          <div className={cn("mt-2", !values.sellable && "pointer-events-none opacity-50")}>
            <Row label="Selling Price" required={values.sellable} error={errors.sellingPrice}>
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
          <Checkbox label={<span className="text-base font-semibold">Purchase Information</span>} checked={values.purchasable} onChange={set("purchasable")} />
          <div className={cn("mt-2", !values.purchasable && "pointer-events-none opacity-50")}>
            <Row label="Cost Price" required={values.purchasable} error={errors.costPrice}>
              <Rupee value={values.costPrice} onChange={set("costPrice")} disabled={!values.purchasable} />
            </Row>
            <Row label="Account" required={values.purchasable} error={errors.purchaseAccountCode}>
              <Select value={values.purchaseAccountCode} onChange={set("purchaseAccountCode")} options={purchaseAccounts} placeholder="Select an expense account" disabled={!values.purchasable} />
            </Row>
            <Row label="Description" error={errors.purchaseDescription}>
              <Textarea value={values.purchaseDescription} onChange={set("purchaseDescription")} maxLength={500} disabled={!values.purchasable} />
            </Row>
            <Row label="Preferred Vendor" error={errors.preferredVendor}>
              <Input value={values.preferredVendor} onChange={set("preferredVendor")} maxLength={150} disabled={!values.purchasable} />
            </Row>
          </div>
        </Card>
      </div>

      {taxable && (
        <Card className="mt-4 px-5 py-4">
          <h3 className="text-base font-semibold text-ink">Default Tax Rates</h3>
          {(rateHint || oldRatePicked) && (
            <p className="mt-2 rounded-md bg-warning-bg px-3 py-2 text-xs text-warning-ink">
              {rateHint ?? "12% and 28% are no longer GST rates for goods (from 22 Sep 2025). Check the rate for this item."}
            </p>
          )}
          <Row label="Intra State Tax Rate" error={errors.gstRate} hint="Within the state: split into CGST + SGST.">
            <Select value={values.gstRate} onChange={set("gstRate")} options={INTRA} />
          </Row>
          <Row label="Inter State Tax Rate" error={errors.interGstRate} hint="To another state: IGST.">
            <Select value={values.interGstRate} onChange={set("interGstRate")} options={INTER} />
          </Row>
        </Card>
      )}

      {message && <p className="mt-3 text-sm text-danger-ink">{message}</p>}
      <div className="sticky bottom-0 mt-4 flex gap-2 border-t border-line bg-canvas py-3">
        {canSave && <Button type="submit" variant="primary" loading={pending}>Save</Button>}
        <ButtonLink href={editing ? `/admin/accounts/items/${item.id}` : "/admin/accounts/items"} variant="secondary">Cancel</ButtonLink>
      </div>

      <HsnSearchDialog open={hsnOpen} onClose={() => setHsnOpen(false)} type={values.type} onPick={pickCode} />
      <UnitsDialog
        open={unitsOpen}
        onClose={() => setUnitsOpen(false)}
        units={units}
        onAdded={(list, code) => { setUnits(list); setValues((v) => ({ ...v, unit: code })); }}
      />
    </form>
  );
}
