"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { AddressBlock, EMPTY_ADDRESS, GST_TREATMENT_OPTIONS, SALUTATIONS, addressText, useNewVendor } from "@/components/admin/finance/purchases/vendor-dialog";
import { savePurchaseAction, voidPurchaseAction } from "@/lib/actions/admin/finance-purchases";

/* Accounts > Purchases forms, laid out like Zoho Books (label left, field right). Accounting is done by the API. */

export const PURCHASES = "/admin/accounts/purchases";
const OUR_STATE = "MP";
const RATES = [0, 0.1, 0.25, 1, 1.5, 3, 5, 18, 40, 12, 28];
const rateOptions = RATES.map((r) => ({ value: String(r), label: `${r}%${[12, 28].includes(r) ? " (old for goods)" : ""}` }));
export const TREATMENT_LABEL = {
  registered_regular: "Registered Business - Regular", registered_composition: "Registered Business - Composition",
  unregistered: "Unregistered Business", consumer: "Consumer", overseas: "Overseas", sez: "Special Economic Zone",
};
const MODES = ["Bank Transfer", "UPI", "NEFT", "RTGS", "IMPS", "Cheque", "Cash", "Wallet", "Card"];
const money2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt = (v) => money2.format(Number(v) || 0);
const today = () => new Date().toISOString().slice(0, 10);

function Row({ label, required, error, hint, children, wide }) {
  return (
    <div className={cn("grid gap-1 py-2 sm:items-start sm:gap-4", wide ? "sm:grid-cols-[180px_minmax(0,1fr)]" : "sm:grid-cols-[180px_minmax(0,420px)]")}>
      <span className={cn("pt-2 text-sm", required ? "text-danger-ink" : "text-ink")}>{label}{required ? "*" : ""}</span>
      <div>
        {children}
        {hint && !error && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
        {error && <p className="mt-1 text-xs text-danger-ink">{error}</p>}
      </div>
    </div>
  );
}

const accountOptions = (list) => list.map((a) => ({ value: a.code, label: `${a.name} (${a.code})${a.group ? ` · ${a.group}` : ""}` }));
const stateOptions = (states) => states.map((s) => ({ value: s.code, label: `[${s.code}] - ${s.name}` }));

function useSave(kind, id, after) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const save = (body) => start(async () => {
    const result = await savePurchaseAction(kind, id ?? null, body);
    if (!result.ok) {
      setErrors(result.fieldErrors ?? {});
      setMessage(result.message);
      notify({ tone: "error", message: result.message });
      return;
    }
    setErrors({});
    setMessage("");
    notify({ tone: "success", message: "Saved. The ledger entry is posted." });
    router.push(after(result.data));
    router.refresh();
  });
  return { save, pending, errors, message };
}

function Footer({ pending, cancelHref, message, label = "Save" }) {
  return (
    <>
      {message && <p className="mt-3 text-sm text-danger-ink">{message}</p>}
      <div className="sticky bottom-0 mt-4 flex gap-2 border-t border-line bg-canvas py-3">
        <Button type="submit" variant="primary" loading={pending}>{label}</Button>
        <ButtonLink href={cancelHref} variant="secondary">Cancel</ButtonLink>
      </div>
    </>
  );
}

/* ---------------- vendor ---------------- */

export function VendorForm({ vendor, meta }) {
  const [tab, setTab] = useState("other");
  const [v, setV] = useState(() => ({
    salutation: vendor?.salutation ?? "", firstName: vendor?.firstName ?? "", lastName: vendor?.lastName ?? "",
    displayName: vendor?.displayName ?? "", companyName: vendor?.companyName ?? "", email: vendor?.email ?? "", phone: vendor?.phone ?? "", mobile: vendor?.mobile ?? "",
    gstTreatment: vendor?.gstTreatment ?? "registered_regular", gstin: vendor?.gstin ?? "", legalName: vendor?.legalName ?? "",
    sourceState: vendor?.sourceState ?? "", pan: vendor?.pan ?? "", msme: vendor?.msme ?? false,
    openingBalance: vendor?.openingBalance ? String(vendor.openingBalance) : "",
    paymentTermsDays: String(vendor?.paymentTermsDays ?? 0), tdsSection: vendor?.tdsSection ?? "", tdsRate: vendor?.tdsRate ?? "",
    bankDetails: vendor?.bankDetails ?? "", remarks: vendor?.remarks ?? "", isActive: vendor?.isActive ?? true,
  }));
  const [billing, setBilling] = useState(() => ({ ...EMPTY_ADDRESS, street1: vendor?.address ?? "" }));
  const [shipping, setShipping] = useState(() => ({ ...EMPTY_ADDRESS, street1: vendor?.shippingAddress ?? "" }));
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e }));
  const { save, pending, errors, message } = useSave("vendor", vendor?.id, (d) => `${PURCHASES}/vendors/${d.id}`);
  const registered = ["registered_regular", "registered_composition", "sez"].includes(v.gstTreatment);
  const states = stateOptions(meta.states);
  const stateName = (code) => meta.states.find((x) => x.code === code)?.name ?? code;
  const text = (a) => (a.attention || a.street2 || a.city || a.state || a.pin || a.phone ? addressText(a, stateName) : a.street1.trim());
  const person = [v.firstName, v.lastName].filter(Boolean).join(" ");
  const suggestions = [...new Set([v.companyName, [v.salutation, person].filter(Boolean).join(" "), person].filter((x) => x && x.trim()))];
  const terms = [["0", "Due on Receipt"], ["7", "Net 7"], ["15", "Net 15"], ["30", "Net 30"], ["45", "Net 45"], ["60", "Net 60"]];
  if (!terms.some(([d]) => d === v.paymentTermsDays)) terms.push([v.paymentTermsDays, `Net ${v.paymentTermsDays}`]);
  const submit = (e) => {
    e.preventDefault();
    save({
      ...v, salutation: v.salutation || null, firstName: v.firstName || null, lastName: v.lastName || null, mobile: v.mobile || null,
      paymentTermsDays: Number(v.paymentTermsDays) || 0, tdsRate: v.tdsRate === "" ? null : Number(v.tdsRate), openingBalance: Number(v.openingBalance) || 0,
      sourceState: v.sourceState || null, gstin: registered ? v.gstin : null, address: text(billing), shippingAddress: text(shipping) || null,
      ...(vendor ? {} : { isActive: undefined }),
    });
  };
  const VTABS = [["other", "Other Details"], ["address", "Address"], ["bank", "Bank Details"], ["remarks", "Remarks"]];
  return (
    <form onSubmit={submit}>
      <Card className="px-5 py-3">
        <Row label="Primary Contact">
          <div className="grid max-w-2xl gap-2 sm:grid-cols-[130px_1fr_1fr]">
            <Select value={v.salutation} onChange={set("salutation")} options={SALUTATIONS} placeholder="Salutation" />
            <Input value={v.firstName} onChange={set("firstName")} placeholder="First Name" maxLength={80} />
            <Input value={v.lastName} onChange={set("lastName")} placeholder="Last Name" maxLength={80} />
          </div>
        </Row>
        <Row label="Company Name" error={errors.companyName}><Input value={v.companyName} onChange={set("companyName")} /></Row>
        <Row label="Display Name" required error={errors.displayName}>
          <Input value={v.displayName} onChange={set("displayName")} list="vendor-form-names" placeholder="Select or type to add" />
          <datalist id="vendor-form-names">{suggestions.map((x) => <option key={x} value={x} />)}</datalist>
        </Row>
        <Row label="Email Address" error={errors.email}><Input type="email" value={v.email} onChange={set("email")} /></Row>
        <Row label="Phone" error={errors.phone || errors.mobile}>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input value={v.phone} onChange={set("phone")} placeholder="Work Phone" inputMode="tel" maxLength={20} />
            <Input value={v.mobile} onChange={set("mobile")} placeholder="Mobile" inputMode="tel" maxLength={20} />
          </div>
        </Row>
      </Card>
      <Card className="mt-4 px-5 py-3">
        <nav className="mb-2 flex gap-6 border-b border-[#ebeaf2]">
          {VTABS.map(([k, l]) => (
            <button key={k} type="button" onClick={() => setTab(k)}
              className={`-mb-px border-b-2 px-1 py-2 text-[14px] ${tab === k ? "border-[#408dfb] font-medium text-ink" : "border-transparent text-ink-soft hover:text-ink"}`}>{l}</button>
          ))}
        </nav>
        {tab === "other" && (
          <>
            <Row label="GST Treatment" required error={errors.gstTreatment}>
              <Select value={v.gstTreatment} onChange={set("gstTreatment")} options={GST_TREATMENT_OPTIONS} />
            </Row>
            {registered && (
              <>
                <Row label="GSTIN / UIN" required error={errors.gstin} hint="State and PAN are read from the GSTIN.">
                  <Input value={v.gstin} onChange={(e) => setV((s) => ({ ...s, gstin: e.target.value.toUpperCase() }))} maxLength={15} />
                </Row>
                <Row label="Business Legal Name" error={errors.legalName}><Input value={v.legalName} onChange={set("legalName")} /></Row>
              </>
            )}
            {v.gstTreatment !== "overseas" && (
              <Row label="Source of Supply" error={errors.sourceState} hint={registered ? "Leave empty to take it from the GSTIN." : null}>
                <Select value={v.sourceState} onChange={set("sourceState")} options={states} placeholder="State" searchable />
              </Row>
            )}
            <Row label="PAN" error={errors.pan}><Input value={v.pan} onChange={(e) => setV((s) => ({ ...s, pan: e.target.value.toUpperCase() }))} maxLength={10} /></Row>
            <Row label="MSME Registered?"><Checkbox checked={v.msme} onChange={set("msme")} label="This vendor is MSME registered" /></Row>
            <Row label="Currency"><span className="block pt-2 text-sm">INR- Indian Rupee</span></Row>
            <Row label="Opening Balance" error={errors.openingBalance} hint="What we already owed this provider on 1 Apr 2026, before these books.">
              <div className="flex max-w-xs items-center"><span className="rounded-l border border-r-0 border-[#d6d6e0] bg-[#f7f7fa] px-2 py-2 text-sm">INR</span>
                <Input type="number" step="0.01" value={v.openingBalance} onChange={set("openingBalance")} className="rounded-l-none" /></div>
            </Row>
            <Row label="Payment Terms" error={errors.paymentTermsDays}>
              <Select value={v.paymentTermsDays} onChange={set("paymentTermsDays")} options={terms.map(([value, label]) => ({ value, label }))} />
            </Row>
            <Row label="TDS" error={errors.tdsSection} hint="Kept back on this vendor's bills, e.g. 194C 2% or 194J 10%.">
              <div className="flex gap-2">
                <Input value={v.tdsSection} onChange={set("tdsSection")} placeholder="Section (194C)" className="w-40" />
                <Input type="number" min="0" max="30" step="0.01" value={v.tdsRate} onChange={set("tdsRate")} placeholder="Rate %" className="w-28" />
              </div>
            </Row>
            {vendor && <Row label="Status"><Checkbox checked={v.isActive} onChange={set("isActive")} label="Active" /></Row>}
          </>
        )}
        {tab === "address" && (
          <div className="grid gap-8 py-2 lg:grid-cols-2">
            <AddressBlock title="Billing Address" value={billing} onChange={setBilling} states={states} />
            <AddressBlock title="Shipping Address" value={shipping} onChange={setShipping} states={states}
              extra={<button type="button" onClick={() => setShipping(billing)} className="text-[13px] font-normal text-[#408dfb] hover:underline">( ↓ Copy billing address )</button>} />
            {errors.address && <span className="text-xs text-danger-ink">{errors.address}</span>}
          </div>
        )}
        {tab === "bank" && (
          <Row label="Bank Details" error={errors.bankDetails}><Textarea value={v.bankDetails} onChange={set("bankDetails")} rows={4} placeholder={"Account holder\nBank\nAccount number\nIFSC"} /></Row>
        )}
        {tab === "remarks" && (
          <Row label="Remarks" error={errors.remarks}><Textarea value={v.remarks} onChange={set("remarks")} rows={4} placeholder="For internal use" /></Row>
        )}
      </Card>
      <Footer pending={pending} message={message} cancelHref={vendor ? `${PURCHASES}/vendors/${vendor.id}` : `${PURCHASES}/vendors`} />
    </form>
  );
}

/* ---------------- tax preview (same maths as the API) ---------------- */

function split(amount, amountIs, rate, intra, applies) {
  const a = Math.round((Number(amount) || 0) * 100);
  const r = applies ? Number(rate) || 0 : 0;
  const taxable = r && amountIs === "inclusive" ? Math.round((a * 100) / (100 + r)) : a;
  const tax = r ? (amountIs === "inclusive" ? a - taxable : Math.round((taxable * r) / 100)) : 0;
  const cgst = intra ? Math.round(tax / 2) : 0;
  return { taxable: taxable / 100, cgst: cgst / 100, sgst: intra ? (tax - cgst) / 100 : 0, igst: intra ? 0 : tax / 100, total: (taxable + tax) / 100, tax: tax / 100 };
}
const claimable = (t, rc) => rc || ["registered_regular", "sez"].includes(t || "registered_regular");
const intraOf = (source, dest, treatment) => treatment !== "overseas" && (!source || source === (dest || OUR_STATE));

/* ---------------- expense ---------------- */

export function ExpenseForm({ expense, meta, vendors: vendorList }) {
  const nv = useNewVendor({ vendors: vendorList, states: stateOptions(meta.states), onCreated: (vd) => pickVendor({ target: { value: String(vd.id) } }, vd) });
  const vendors = nv.list;
  const vendorById = useMemo(() => new Map(vendors.map((x) => [String(x.id), x])), [vendors]);
  const [v, setV] = useState(() => ({
    date: expense?.date ?? today(), expenseAccountCode: expense?.expenseAccountCode ?? "", amount: expense?.amount ?? "",
    paidThroughCode: expense?.paidThroughCode ?? "", expenseType: expense?.expenseType ?? "services", hsnSac: expense?.hsnSac ?? "",
    vendorId: expense?.vendorId ? String(expense.vendorId) : "", gstTreatment: expense?.gstTreatment ?? "",
    sourceState: expense?.sourceState ?? "", destinationState: expense?.destinationState ?? OUR_STATE,
    reverseCharge: expense?.reverseCharge ?? false, gstRate: String(expense?.gstRate ?? 0), amountIs: expense?.amountIs ?? "inclusive",
    invoiceNo: expense?.invoiceNo ?? "", notes: expense?.notes ?? "",
  }));
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e }));
  const pickVendor = (e, given) => {
    const id = e.target.value;
    const vd = given ?? vendorById.get(id);
    setV((s) => ({ ...s, vendorId: id, gstTreatment: vd?.gstTreatment ?? s.gstTreatment, sourceState: vd?.sourceState ?? s.sourceState }));
  };
  const { save, pending, errors, message } = useSave("expense", expense?.id, (d) => `${PURCHASES}/expenses/${d.id}`);
  const treatment = v.gstTreatment || (Number(v.gstRate) > 0 ? "registered_regular" : "unregistered");
  const applies = Number(v.gstRate) > 0 && claimable(treatment, v.reverseCharge);
  const s = split(v.amount, v.amountIs, v.gstRate, intraOf(v.sourceState || OUR_STATE, v.destinationState, treatment), applies);
  const submit = (e) => {
    e.preventDefault();
    save({
      ...v, amount: Number(v.amount) || 0, gstRate: Number(v.gstRate) || 0, vendorId: v.vendorId ? Number(v.vendorId) : null,
      gstTreatment: v.gstTreatment || null, sourceState: v.sourceState || null, hsnSac: v.hsnSac || null,
    });
  };
  return (
    <form onSubmit={submit}>
      <Card className="px-5 py-3">
        <Row label="Date" required error={errors.date}><Input type="date" value={v.date} onChange={set("date")} /></Row>
        <Row label="Expense Account" required error={errors.expenseAccountCode}>
          <Select value={v.expenseAccountCode} onChange={set("expenseAccountCode")} options={accountOptions(meta.accounts.expense)} placeholder="Select an account" />
        </Row>
        <Row label="Amount" required error={errors.amount}>
          <div className="flex gap-2">
            <Input type="number" min="0" step="0.01" value={v.amount} onChange={set("amount")} />
            <Select value={v.amountIs} onChange={set("amountIs")} options={[{ value: "inclusive", label: "Tax Inclusive" }, { value: "exclusive", label: "Tax Exclusive" }]} className="w-40" />
          </div>
        </Row>
        <Row label="Paid Through" required error={errors.paidThroughCode} hint="Bank, cash, wallet, or the person who paid (reimbursement payable).">
          <Select value={v.paidThroughCode} onChange={set("paidThroughCode")} options={accountOptions(meta.accounts.paidThrough)} placeholder="Select an account" />
        </Row>
      </Card>
      <Card className="mt-4 px-5 py-3">
        <Row label="Expense Type">
          <div className="flex gap-4 pt-2 text-sm">
            {["goods", "services"].map((t) => (
              <label key={t} className="flex items-center gap-1.5"><input type="radio" checked={v.expenseType === t} onChange={() => setV((x) => ({ ...x, expenseType: t }))} />{t === "goods" ? "Goods" : "Services"}</label>
            ))}
          </div>
        </Row>
        <Row label={v.expenseType === "goods" ? "HSN Code" : "SAC"} error={errors.hsnSac}><Input value={v.hsnSac} onChange={set("hsnSac")} maxLength={8} /></Row>
        <Row label="Vendor" error={errors.vendorId}>
          <Select value={v.vendorId} onChange={pickVendor} options={vendors.map((x) => ({ value: String(x.id), label: x.displayName }))} placeholder="No vendor" searchable footer={nv.footer} />
          {nv.dialog}
        </Row>
        <Row label="GST Treatment" error={errors.gstTreatment} hint={v.vendorId ? "From the vendor; change only for this expense." : null}>
          <Select value={v.gstTreatment} onChange={set("gstTreatment")} options={GST_TREATMENT_OPTIONS} placeholder="Select" />
        </Row>
        {treatment !== "overseas" && (
          <Row label="Source of Supply" error={errors.sourceState}>
            <Select value={v.sourceState} onChange={set("sourceState")} options={stateOptions(meta.states)} placeholder="State" />
          </Row>
        )}
        <Row label="Destination of Supply"><Select value={v.destinationState} onChange={set("destinationState")} options={stateOptions(meta.states)} /></Row>
        <Row label="Reverse Charge"><Checkbox checked={v.reverseCharge} onChange={set("reverseCharge")} label="This transaction is applicable for reverse charge" /></Row>
        <Row label="Tax" error={errors.gstRate}><Select value={v.gstRate} onChange={set("gstRate")} options={rateOptions} /></Row>
        <Row label="Invoice#" error={errors.invoiceNo}><Input value={v.invoiceNo} onChange={set("invoiceNo")} /></Row>
        <Row label="Notes" error={errors.notes}><Textarea value={v.notes} onChange={set("notes")} rows={2} maxLength={500} /></Row>
        <div className="mt-2 rounded-md bg-surface px-4 py-3 text-sm">
          <p className="font-medium text-ink">Entry preview</p>
          <p className="text-ink-soft">
            {v.expenseAccountCode || "Expense"} ₹{fmt(s.taxable)}
            {applies ? (s.cgst ? ` · Input CGST ₹${fmt(s.cgst)} + SGST ₹${fmt(s.sgst)}` : ` · Input IGST ₹${fmt(s.igst)}`) : Number(v.gstRate) > 0 ? " · GST stays in the cost (vendor not registered)" : ""}
            {" · "}Paid ₹{fmt(v.reverseCharge && applies ? s.taxable : s.total)}
            {v.reverseCharge && applies ? ` · GST ₹${fmt(s.tax)} payable by us (reverse charge)` : ""}
          </p>
        </div>
      </Card>
      <Footer pending={pending} message={message} cancelHref={expense?.id ? `${PURCHASES}/expenses/${expense.id}` : `${PURCHASES}/expenses`} />
    </form>
  );
}

/* ---------------- bill ---------------- */

const blankLine = { itemId: "", description: "", accountCode: "", hsnSac: "", quantity: "1", rate: "", gstRate: "18" };

/** Bill, or with variant="credit" a vendor credit (the provider's credit note): same item table, no due date / TDS / reverse charge. */
export function BillForm({ bill, meta, vendors: vendorList, items, variant = "bill", bills = [] }) {
  const nv = useNewVendor({ vendors: vendorList, states: stateOptions(meta.states), onCreated: (vd) => pickVendor({ target: { value: String(vd.id) } }, vd) });
  const vendors = nv.list;
  const isCredit = variant === "credit";
  const vendorById = useMemo(() => new Map(vendors.map((x) => [String(x.id), x])), [vendors]);
  const itemById = useMemo(() => new Map(items.map((x) => [String(x.id), x])), [items]);
  const [v, setV] = useState(() => ({
    vendorId: bill?.vendorId ? String(bill.vendorId) : "", billNo: (isCredit ? bill?.creditNo : bill?.billNo) ?? "", orderNo: bill?.orderNo ?? "",
    billDate: (isCredit ? bill?.date : bill?.billDate) ?? today(), refBillId: bill?.billId ? String(bill.billId) : "", paymentTermsDays: String(bill?.paymentTermsDays ?? ""), dueDate: bill?.dueDate ?? "",
    sourceState: bill?.sourceState ?? "", reverseCharge: bill?.reverseCharge ?? false, subject: bill?.subject ?? "", notes: bill?.notes ?? "",
    discount: bill?.discount ? String(bill.discount) : "", adjustment: bill?.adjustment ? String(bill.adjustment) : "",
    tdsSection: bill?.tdsSection ?? "", tdsRate: bill?.tdsRate != null ? String(bill.tdsRate) : "",
    lines: bill?.lines?.map((l) => ({ itemId: l.itemId ? String(l.itemId) : "", description: l.description ?? "", accountCode: l.accountCode,
      hsnSac: l.hsnSac ?? "", quantity: String(l.quantity), rate: String(l.rate), gstRate: String(l.gstRate) })) ?? [{ ...blankLine }],
  }));
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e }));
  const setLine = (i, k, val) => setV((s) => ({ ...s, lines: s.lines.map((l, j) => (j === i ? { ...l, [k]: val } : l)) }));
  const pickItem = (i, id) => {
    const it = itemById.get(id);
    setV((s) => ({ ...s, lines: s.lines.map((l, j) => (j !== i ? l : !it ? { ...l, itemId: "" } : {
      ...l, itemId: id, description: it.purchaseDescription || it.name, accountCode: it.purchaseAccount?.code ?? l.accountCode,
      hsnSac: it.hsnSac ?? "", rate: it.costPrice != null ? String(it.costPrice) : l.rate, gstRate: String(it.gstRate ?? l.gstRate),
    })) }));
  };
  const pickVendor = (e, given) => {
    const vd = given ?? vendorById.get(e.target.value);
    setV((s) => ({ ...s, vendorId: e.target.value, sourceState: vd?.sourceState ?? "", paymentTermsDays: String(vd?.paymentTermsDays ?? ""),
      tdsSection: vd?.tdsSection ?? s.tdsSection, tdsRate: vd?.tdsRate != null ? String(vd.tdsRate) : s.tdsRate }));
  };
  const vendor = vendorById.get(v.vendorId);
  const treatment = vendor?.gstTreatment ?? "registered_regular";
  const intra = intraOf(v.sourceState || vendor?.sourceState || OUR_STATE, OUR_STATE, treatment);
  const totals = useMemo(() => {
    const gross = v.lines.map((l) => Math.round((Number(l.rate) || 0) * 100 * (Number(l.quantity) || 0)));
    const sub = gross.reduce((a, b) => a + b, 0);
    const disc = Math.min(Math.round((Number(v.discount) || 0) * 100), sub);
    let left = disc;
    let taxable = 0;
    let tax = 0;
    v.lines.forEach((l, i) => {
      const share = i === v.lines.length - 1 ? left : sub ? Math.round((disc * gross[i]) / sub) : 0;
      left -= share;
      const sp = split((gross[i] - share) / 100, "exclusive", l.gstRate, intra, Number(l.gstRate) > 0 && claimable(treatment, v.reverseCharge));
      taxable += Math.round(sp.taxable * 100);
      tax += Math.round(sp.tax * 100);
    });
    const total = taxable + (v.reverseCharge && !isCredit ? 0 : tax) + (isCredit ? 0 : Math.round((Number(v.adjustment) || 0) * 100));
    const tds = isCredit ? 0 : Math.round((taxable * (Number(v.tdsRate) || 0)) / 100);
    return { sub: sub / 100, discount: disc / 100, taxable: taxable / 100, tax: tax / 100, total: total / 100, tds: tds / 100, payable: (total - tds) / 100 };
  }, [v, intra, treatment, isCredit]);
  const { save, pending, errors, message } = useSave(isCredit ? "credit" : "bill", bill?.id, (d) => (isCredit ? `${PURCHASES}/vendor-credits/${d.id}` : `${PURCHASES}/bills/${d.id}`));
  const submit = (e) => {
    e.preventDefault();
    const lines = v.lines.filter((l) => l.accountCode || Number(l.rate)).map((l) => ({
      itemId: l.itemId ? Number(l.itemId) : null, description: l.description || null, accountCode: l.accountCode, hsnSac: l.hsnSac || null,
      quantity: Number(l.quantity) || 0, rate: Number(l.rate) || 0, gstRate: Number(l.gstRate) || 0,
    }));
    if (isCredit) {
      save({
        vendorId: Number(v.vendorId) || 0, creditNo: v.billNo, date: v.billDate, billId: v.refBillId ? Number(v.refBillId) : null,
        sourceState: v.sourceState || null, subject: v.subject || null, notes: v.notes || null, discount: Number(v.discount) || 0, lines,
      });
      return;
    }
    save({
      vendorId: Number(v.vendorId) || 0, billNo: v.billNo, orderNo: v.orderNo || null, billDate: v.billDate, dueDate: v.dueDate || undefined,
      paymentTermsDays: v.paymentTermsDays === "" ? undefined : Number(v.paymentTermsDays), sourceState: v.sourceState || null,
      reverseCharge: v.reverseCharge, subject: v.subject || null, notes: v.notes || null, discount: Number(v.discount) || 0,
      adjustment: Number(v.adjustment) || 0, tdsSection: v.tdsSection || null, tdsRate: v.tdsRate === "" ? null : Number(v.tdsRate), lines,
    });
  };
  const expenseAccounts = accountOptions(meta.accounts.expense);
  return (
    <form onSubmit={submit}>
      <Card className="px-5 py-3">
        <Row label="Vendor Name" required error={errors.vendorId}>
          <Select value={v.vendorId} onChange={pickVendor} options={vendors.map((x) => ({ value: String(x.id), label: x.displayName }))} placeholder="Select a Vendor" searchable footer={nv.footer} />
          {nv.dialog}
          {vendor && <p className="mt-1 text-xs text-ink-muted">{TREATMENT_LABEL[vendor.gstTreatment]}{vendor.gstin ? ` · GSTIN ${vendor.gstin}` : ""}{vendor.sourceState ? ` · ${vendor.sourceState}` : ""}</p>}
        </Row>
        {isCredit ? (
          <>
            <Row label="Credit Note#" required error={errors.creditNo}><Input value={v.billNo} onChange={set("billNo")} /></Row>
            <Row label="Credit Note Date" required error={errors.date}><Input type="date" value={v.billDate} onChange={set("billDate")} /></Row>
            <Row label="Against Bill" error={errors.billId} hint="Optional: the bill this credit note is for.">
              <Select value={v.refBillId} onChange={set("refBillId")} placeholder="None"
                options={bills.filter((b) => String(b.vendorId) === v.vendorId).map((b) => ({ value: String(b.id), label: `${b.billNo} · ${b.billDate} · ₹${fmt(b.payable)}` }))} />
            </Row>
          </>
        ) : (
          <>
            <Row label="Bill#" required error={errors.billNo}><Input value={v.billNo} onChange={set("billNo")} /></Row>
            <Row label="Order Number" error={errors.orderNo}><Input value={v.orderNo} onChange={set("orderNo")} /></Row>
            <Row label="Bill Date" required error={errors.billDate}><Input type="date" value={v.billDate} onChange={set("billDate")} /></Row>
            <Row label="Due Date" error={errors.dueDate} hint="Empty = bill date + the vendor's payment terms."><Input type="date" value={v.dueDate} onChange={set("dueDate")} /></Row>
            <Row label="Reverse Charge"><Checkbox checked={v.reverseCharge} onChange={set("reverseCharge")} label="This transaction is applicable for reverse charge" /></Row>
          </>
        )}
        <Row label="Subject" error={errors.subject}><Textarea value={v.subject} onChange={set("subject")} rows={2} maxLength={250} /></Row>
      </Card>
      <Card className="mt-4 overflow-x-auto px-0 py-0">
        <div className="border-b border-line px-5 py-3 text-base font-semibold text-ink">Item Table <span className="text-xs font-normal text-ink-muted">({intra ? "CGST + SGST" : "IGST"})</span></div>
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-surface text-xs uppercase text-ink-muted">
            <tr><th className="px-3 py-2 text-left">Item Details</th><th className="px-3 py-2 text-left">Account</th><th className="px-3 py-2 text-right">Quantity</th><th className="px-3 py-2 text-right">Rate</th><th className="px-3 py-2 text-left">Tax</th><th className="px-3 py-2 text-right">Amount</th><th /></tr>
          </thead>
          <tbody>
            {v.lines.map((l, i) => (
              <tr key={i} className="border-t border-line align-top">
                <td className="w-[28%] px-3 py-2">
                  <Select value={l.itemId} onChange={(e) => pickItem(i, e.target.value)} options={items.map((it) => ({ value: String(it.id), label: it.name }))} placeholder="Type or pick an item" />
                  <Input className="mt-1" value={l.description} onChange={(e) => setLine(i, "description", e.target.value)} placeholder="Description" />
                </td>
                <td className="w-[26%] px-3 py-2"><Select value={l.accountCode} onChange={(e) => setLine(i, "accountCode", e.target.value)} options={expenseAccounts} placeholder="Select an account" /></td>
                <td className="w-24 px-3 py-2"><Input type="number" min="0" step="0.001" className="text-right" value={l.quantity} onChange={(e) => setLine(i, "quantity", e.target.value)} /></td>
                <td className="w-32 px-3 py-2"><Input type="number" min="0" step="0.01" className="text-right" value={l.rate} onChange={(e) => setLine(i, "rate", e.target.value)} /></td>
                <td className="w-36 px-3 py-2"><Select value={l.gstRate} onChange={(e) => setLine(i, "gstRate", e.target.value)} options={rateOptions} /></td>
                <td className="px-3 py-2 pt-4 text-right tabular">{fmt((Number(l.rate) || 0) * (Number(l.quantity) || 0))}</td>
                <td className="px-2 py-2">{v.lines.length > 1 && <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove line" onClick={() => setV((s) => ({ ...s, lines: s.lines.filter((_, j) => j !== i) }))}><Trash2 className="size-4" /></Button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {errors.lines && <p className="px-5 text-xs text-danger-ink">{errors.lines}</p>}
        <div className="flex flex-wrap justify-between gap-4 px-5 py-4">
          <Button type="button" variant="secondary" size="sm" onClick={() => setV((s) => ({ ...s, lines: [...s.lines, { ...blankLine }] }))}><Plus className="size-4" />Add New Row</Button>
          {items.length === 0 && (
            <p className="mt-2 text-xs text-ink-soft">
              No purchase items yet: this list shows the Items that have Purchase Information ticked (as in Zoho).
              Add one in <a href="/admin/accounts/items" target="_blank" rel="noopener noreferrer" className="text-[#408dfb] hover:underline">Items</a>, or leave it blank and just pick the account.
            </p>
          )}
          <div className="w-full max-w-sm space-y-2 rounded-md bg-surface px-4 py-3 text-sm">
            <div className="flex justify-between"><span>Sub Total</span><span className="tabular">{fmt(totals.sub)}</span></div>
            <div className="flex items-center justify-between gap-2"><span>Discount (₹)</span><Input type="number" min="0" step="0.01" value={v.discount} onChange={set("discount")} className="w-28 text-right" /></div>
            <div className="flex justify-between"><span>{intra ? "CGST + SGST" : "IGST"}{v.reverseCharge ? " (reverse charge, we pay)" : ""}</span><span className="tabular">{fmt(totals.tax)}</span></div>
            {!isCredit && <div className="flex items-center justify-between gap-2"><span>Adjustment (₹)</span><Input type="number" step="0.01" value={v.adjustment} onChange={set("adjustment")} className="w-28 text-right" /></div>}
            <div className="flex justify-between border-t border-line pt-2 font-semibold"><span>Total</span><span className="tabular">₹{fmt(totals.total)}</span></div>
            {!isCredit && <div className="flex items-center justify-between gap-2">
              <span>TDS</span>
              <span className="flex gap-1"><Input value={v.tdsSection} onChange={set("tdsSection")} placeholder="194C" className="w-20" /><Input type="number" min="0" max="30" step="0.01" value={v.tdsRate} onChange={set("tdsRate")} placeholder="%" className="w-16 text-right" /></span>
            </div>}
            {!isCredit && totals.tds > 0 && <div className="flex justify-between text-ink-soft"><span>TDS kept back · payable to vendor</span><span className="tabular">-{fmt(totals.tds)} · ₹{fmt(totals.payable)}</span></div>}
          </div>
        </div>
      </Card>
      <Card className="mt-4 px-5 py-3"><Row label="Notes" error={errors.notes} hint="Internal, not on any PDF."><Textarea value={v.notes} onChange={set("notes")} rows={2} /></Row></Card>
      <Footer pending={pending} message={message} label={isCredit ? "Save" : "Save as Open"}
        cancelHref={isCredit ? (bill?.id ? `${PURCHASES}/vendor-credits/${bill.id}` : `${PURCHASES}/vendor-credits`) : bill?.id ? `${PURCHASES}/bills/${bill.id}` : `${PURCHASES}/bills`} />
    </form>
  );
}

/* ---------------- payment made ---------------- */

/**
 * Record a payment made, or (with `payment`) Zoho's Edit of one: then the vendor, amount and bills stay as they are
 * (void and record again to change those) and date, mode, paid through, reference and notes can change.
 */
export function PaymentForm({ meta, vendors: vendorList, bills, vendorId: initialVendor, payment = null }) {
  const nv = useNewVendor({ vendors: vendorList, states: stateOptions(meta.states), onCreated: (vd) => pickPaymentVendor(String(vd.id)) });
  const vendors = nv.list;
  const editing = !!payment;
  const [v, setV] = useState(editing
    ? { vendorId: String(payment.vendorId), date: String(payment.date).slice(0, 10), amount: String(payment.amount), paidThroughCode: payment.paidThroughCode ?? "",
      mode: payment.mode ?? "", reference: payment.reference ?? "", notes: payment.notes ?? "", reason: "" }
    : { vendorId: initialVendor ? String(initialVendor) : "", date: today(), amount: "", paidThroughCode: "", mode: "Bank Transfer", reference: "", notes: "" });
  const [alloc, setAlloc] = useState({});
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));
  const router = useRouter();
  function pickPaymentVendor(id) {
    setAlloc({});
    setV((s) => ({ ...s, vendorId: id }));
    router.replace(`${PURCHASES}/payments/new?vendorId=${id}`, { scroll: false });
  }
  const vendorBills = bills.filter((b) => String(b.vendorId) === v.vendorId && b.balanceDue > 0);
  const used = Object.values(alloc).reduce((a, x) => a + (Number(x) || 0), 0);
  const payFull = () => {
    const next = Object.fromEntries(vendorBills.map((b) => [b.id, String(b.balanceDue)]));
    setAlloc(next);
    setV((s) => ({ ...s, amount: String(Math.round(vendorBills.reduce((a, b) => a + b.balanceDue, 0) * 100) / 100) }));
  };
  const { save, pending, errors, message } = useSave("payment", payment?.id ?? null, (d) => `${PURCHASES}/payments/${d.id}`);
  const submit = (e) => {
    e.preventDefault();
    if (editing) {
      save({ date: v.date, paidThroughCode: v.paidThroughCode, mode: v.mode || null, reference: v.reference || null, notes: v.notes || null, reason: v.reason || null });
      return;
    }
    save({
      vendorId: Number(v.vendorId) || 0, date: v.date, amount: Number(v.amount) || 0, paidThroughCode: v.paidThroughCode, mode: v.mode || null,
      reference: v.reference || null, notes: v.notes || null,
      bills: Object.entries(alloc).filter(([, a]) => Number(a) > 0).map(([billId, a]) => ({ billId: Number(billId), amount: Number(a) })),
    });
  };
  return (
    <form onSubmit={submit}>
      <Card className="px-5 py-3">
        <Row label="Vendor Name" required error={errors.vendorId}>
          {editing ? <div className="py-2 text-sm font-medium text-ink">{payment.vendorName}</div> : (
            <>
              <Select value={v.vendorId} searchable onChange={(e) => pickPaymentVendor(e.target.value)} footer={nv.footer}
                options={vendors.map((x) => ({ value: String(x.id), label: x.displayName }))} placeholder="Select Vendor" />
              {nv.dialog}
            </>
          )}
        </Row>
        <Row label="Payment Made" required error={errors.amount}>
          <div className="flex items-center gap-2">
            <Input type="number" min="0" step="0.01" value={v.amount} onChange={set("amount")} disabled={editing} title={editing ? "To change the amount, void this payment and record it again." : undefined} />
            {vendorBills.length > 0 && <Button type="button" variant="link" size="sm" onClick={payFull}>Pay in full</Button>}
          </div>
        </Row>
        <Row label="Payment Date" required error={errors.date}><Input type="date" value={v.date} onChange={set("date")} /></Row>
        <Row label="Payment Mode"><Select value={v.mode} onChange={set("mode")} options={MODES} /></Row>
        <Row label="Paid Through" required error={errors.paidThroughCode}>
          <Select value={v.paidThroughCode} onChange={set("paidThroughCode")} options={accountOptions(meta.accounts.paidThrough)} placeholder="Select an account" />
        </Row>
        <Row label="Reference#" error={errors.reference} hint="UTR / cheque number."><Input value={v.reference} onChange={set("reference")} /></Row>
      </Card>
      {editing ? (
        <Card className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-surface text-xs uppercase text-ink-muted">
              <tr><th className="px-3 py-2 text-left">Date</th><th className="px-3 py-2 text-left">Bill#</th><th className="px-3 py-2 text-right">Bill Amount</th><th className="px-3 py-2 text-right">Payment</th></tr>
            </thead>
            <tbody>
              {(payment.bills ?? []).length === 0 && <tr><td colSpan={4} className="px-3 py-6 text-center text-ink-muted">Not set against any bill (kept as an advance).</td></tr>}
              {(payment.bills ?? []).map((b) => (
                <tr key={b.id} className="border-t border-line">
                  <td className="px-3 py-2">{String(b.billDate).slice(0, 10)}</td><td className="px-3 py-2">{b.billNo}</td>
                  <td className="px-3 py-2 text-right tabular">{fmt(b.payable)}</td><td className="px-3 py-2 text-right tabular">{fmt(b.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-5 py-3 text-xs text-ink-muted">The bills and amount stay as recorded; to change them, void this payment and record it again.</p>
        </Card>
      ) : (
      <Card className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-surface text-xs uppercase text-ink-muted">
            <tr><th className="px-3 py-2 text-left">Date</th><th className="px-3 py-2 text-left">Bill#</th><th className="px-3 py-2 text-right">Bill Amount</th><th className="px-3 py-2 text-right">Amount Due</th><th className="px-3 py-2 text-right">Payment</th></tr>
          </thead>
          <tbody>
            {vendorBills.length === 0 ? (
              <tr><td colSpan={5} className="px-3 py-6 text-center text-ink-muted">{v.vendorId ? "There are no unpaid bills for this vendor. The payment is kept as an advance." : "Pick a vendor to see the unpaid bills."}</td></tr>
            ) : vendorBills.map((b) => (
              <tr key={b.id} className="border-t border-line">
                <td className="px-3 py-2">{b.billDate}</td><td className="px-3 py-2">{b.billNo}</td>
                <td className="px-3 py-2 text-right tabular">{fmt(b.payable)}</td><td className="px-3 py-2 text-right tabular">{fmt(b.balanceDue)}</td>
                <td className="px-3 py-2 text-right"><Input type="number" min="0" max={b.balanceDue} step="0.01" className="ml-auto w-32 text-right" value={alloc[b.id] ?? ""} onChange={(e) => setAlloc((s) => ({ ...s, [b.id]: e.target.value }))} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex justify-end gap-6 px-5 py-3 text-sm">
          <span>Amount used for Payments: <b className="tabular">₹{fmt(used)}</b></span>
          <span>Amount in Excess: <b className={cn("tabular", (Number(v.amount) || 0) - used < 0 && "text-danger-ink")}>₹{fmt((Number(v.amount) || 0) - used)}</b></span>
        </div>
      </Card>
      )}
      <Card className="mt-4 px-5 py-3">
        <Row label="Notes" hint="Internal use."><Textarea value={v.notes} onChange={set("notes")} rows={2} /></Row>
        {editing && <Row label="Reason for change" error={errors.reason}><Input value={v.reason} onChange={set("reason")} placeholder="Why is this payment being changed?" /></Row>}
      </Card>
      <Footer pending={pending} message={message} label={editing ? "Save" : "Save as Paid"} cancelHref={editing ? `${PURCHASES}/payments/${payment.id}` : `${PURCHASES}/payments`} />
    </form>
  );
}

/* ---------------- void ---------------- */

export function VoidButton({ kind, id, label = "Delete", disabledReason, paidNote = false }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const { notify } = useToast();
  const router = useRouter();
  if (disabledReason) return <Button variant="secondary" size="sm" disabled title={disabledReason}>{label}</Button>;
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>{label}</Button>
      <ConfirmDialog open={open} onClose={() => setOpen(false)} title={`${label} this ${kind === "payment" ? "payment" : kind}?`}
        description={`Its ledger entry is cancelled with a mirror (reversal) entry, as books cannot erase an entry; the record stays, marked Void.${paidNote ? " The payments on this bill stay and become an advance to the provider (unused credit); credits applied come off." : ""}`} confirmLabel={label} requireReason loading={pending}
        onConfirm={(reason) => start(async () => {
          const r = await voidPurchaseAction(kind, id, reason);
          if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
          notify({ tone: "success", message: "Deleted (void); the entry is reversed." });
          setOpen(false);
          router.refresh();
        })} />
    </>
  );
}
