"use client";

import { useMemo, useState, useTransition } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { savePurchaseAction } from "@/lib/actions/admin/finance-purchases";

/*
 * Zoho Books' "New Vendor" (our Providers): Primary Contact (salutation, first / last name), Company Name, Display
 * Name, Email, Work Phone / Mobile, and the tabs Other Details (GST treatment, GSTIN, source of supply, PAN, MSME,
 * payment terms, TDS), Address (billing + shipping with "Copy billing address"), Bank Details and Remarks.
 * Used from the bank line panel's Vendor list ("+ New Vendor"); onCreated gets the saved provider.
 */

/** GST treatments as Zoho lists them, with the line under each name. */
export const GST_TREATMENT_OPTIONS = [
  { value: "registered_regular", label: "Registered Business - Regular", hint: "Business that is registered under GST" },
  { value: "registered_composition", label: "Registered Business - Composition", hint: "Business that is registered under the Composition Scheme in GST" },
  { value: "unregistered", label: "Unregistered Business", hint: "Business that has not been registered under GST" },
  { value: "consumer", label: "Consumer", hint: "A customer who is a regular consumer" },
  { value: "overseas", label: "Overseas", hint: "Persons with whom you do import or export of supplies outside India" },
  { value: "sez", label: "Special Economic Zone", hint: "Business (Unit) that is located in a Special Economic Zone (SEZ) of India or a SEZ Developer" },
];

export const SALUTATIONS = ["Mr.", "Mrs.", "Ms.", "Miss.", "Dr."];
export const TERMS = [["0", "Due on Receipt"], ["15", "Net 15"], ["30", "Net 30"], ["45", "Net 45"], ["60", "Net 60"]];
const TABS = [["other", "Other Details"], ["address", "Address"], ["bank", "Bank Details"], ["remarks", "Remarks"]];
export const EMPTY_ADDRESS = { attention: "", street1: "", street2: "", city: "", state: "", pin: "", phone: "" };

/** Address parts -> the one text block the books keep (also what the PDFs print). */
export function addressText(a, stateName) {
  const cityLine = [a.city, [stateName(a.state), a.pin].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return [a.attention, a.street1, a.street2, cityLine, a.phone ? `Phone: ${a.phone}` : ""].filter((x) => String(x).trim()).join("\n");
}

export function Row({ label, required, children, info }) {
  return (
    <div className="grid items-start gap-2 py-1.5 sm:grid-cols-[150px_1fr]">
      <span className={cn("pt-2 text-[13px]", required ? "text-[#d6475d]" : "text-ink")} title={info}>{label}{required ? "*" : ""}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function AddressBlock({ title, value, onChange, states, extra }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  return (
    <div>
      <h4 className="mb-2 text-[15px] font-medium text-ink">{title} {extra}</h4>
      <Row label="Attention"><Input value={value.attention} onChange={set("attention")} /></Row>
      <Row label="Address">
        <Textarea value={value.street1} onChange={set("street1")} rows={2} placeholder="Street 1" />
        <Textarea value={value.street2} onChange={set("street2")} rows={2} placeholder="Street 2" className="mt-2" />
      </Row>
      <Row label="City"><Input value={value.city} onChange={set("city")} /></Row>
      <Row label="State"><Select value={value.state} onChange={set("state")} options={states} placeholder="Select or type to add" searchable /></Row>
      <Row label="Pin Code"><Input value={value.pin} onChange={set("pin")} inputMode="numeric" maxLength={6} /></Row>
      <Row label="Phone"><Input value={value.phone} onChange={set("phone")} inputMode="tel" maxLength={20} /></Row>
    </div>
  );
}

export function NewVendorDialog({ open, onClose, onCreated, states = [], initialName = "" }) {
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState({});
  const [tab, setTab] = useState("other");
  const [v, setV] = useState({
    salutation: "", firstName: "", lastName: "", companyName: "", displayName: initialName, email: "", phone: "", mobile: "",
    gstTreatment: "registered_regular", gstin: "", legalName: "", sourceState: "", pan: "", msme: false, paymentTermsDays: "0", tdsSection: "", tdsRate: "",
    bankHolder: "", bankName: "", bankAccount: "", bankIfsc: "", remarks: "",
  });
  const [billing, setBilling] = useState(EMPTY_ADDRESS);
  const [shipping, setShipping] = useState(EMPTY_ADDRESS);
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e }));
  const registered = ["registered_regular", "registered_composition", "sez"].includes(v.gstTreatment);
  const stateName = (code) => states.find((s) => s.value === code)?.label?.replace(/^\[\w+\]\s*-\s*/, "") ?? code;
  // Display Name suggestions, like Zoho: company name, "Salutation First Last", "First Last".
  const person = [v.firstName, v.lastName].filter(Boolean).join(" ");
  const suggestions = [...new Set([v.companyName, [v.salutation, person].filter(Boolean).join(" "), person].filter((x) => x && x.trim()))];

  const submit = () => {
    const bank = [v.bankHolder && `Account holder: ${v.bankHolder}`, v.bankName && `Bank: ${v.bankName}`, v.bankAccount && `Account number: ${v.bankAccount}`, v.bankIfsc && `IFSC: ${v.bankIfsc}`]
      .filter(Boolean).join("\n");
    const body = {
      displayName: v.displayName.trim(), salutation: v.salutation || null, firstName: v.firstName || null, lastName: v.lastName || null,
      companyName: v.companyName || null, email: v.email || null, phone: v.phone || null, mobile: v.mobile || null,
      gstTreatment: v.gstTreatment, gstin: registered ? v.gstin || null : null, legalName: v.legalName || null,
      sourceState: v.gstTreatment === "overseas" ? null : v.sourceState || null, pan: v.pan || null, msme: !!v.msme,
      paymentTermsDays: Number(v.paymentTermsDays) || 0, tdsSection: v.tdsSection || null, tdsRate: v.tdsRate === "" ? null : Number(v.tdsRate),
      address: addressText(billing, stateName) || null, shippingAddress: addressText(shipping, stateName) || null,
      bankDetails: bank || null, remarks: v.remarks || null,
    };
    if (!body.displayName) { setErrors({ displayName: "Enter the display name." }); return; }
    start(async () => {
      const r = await savePurchaseAction("vendor", null, body);
      if (!r.ok) {
        setErrors(r.fieldErrors ?? {});
        notify({ tone: "error", message: r.message });
        if (r.fieldErrors?.gstin || r.fieldErrors?.pan) setTab("other");
        return;
      }
      notify({ tone: "success", message: `Provider ${r.data.displayName} added.` });
      onCreated?.(r.data);
      onClose?.();
    });
  };
  const err = (k) => (errors[k] ? <span className="mt-1 block text-xs text-danger-ink">{errors[k]}</span> : null);

  return (
    <Dialog open={open} onClose={onClose} title="New Vendor" size="xl"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="primary" loading={pending} onClick={submit}>Save</Button></>}>
      <div className="text-[13px]">
        <Row label="Primary Contact" info="The person you deal with at this provider.">
          <div className="grid gap-2 sm:grid-cols-[130px_1fr_1fr]">
            <Select value={v.salutation} onChange={set("salutation")} options={SALUTATIONS} placeholder="Salutation" />
            <Input value={v.firstName} onChange={set("firstName")} placeholder="First Name" maxLength={80} />
            <Input value={v.lastName} onChange={set("lastName")} placeholder="Last Name" maxLength={80} />
          </div>
        </Row>
        <Row label="Company Name"><Input value={v.companyName} onChange={set("companyName")} maxLength={150} className="max-w-md" /></Row>
        <Row label="Display Name" required info="The name shown everywhere in the books.">
          <Input value={v.displayName} onChange={set("displayName")} list="vendor-display-names" placeholder="Select or type to add" maxLength={150} className="max-w-md" />
          <datalist id="vendor-display-names">{suggestions.map((x) => <option key={x} value={x} />)}</datalist>
          {err("displayName")}
        </Row>
        <Row label="Email Address"><Input type="email" value={v.email} onChange={set("email")} maxLength={150} className="max-w-md" />{err("email")}</Row>
        <Row label="Phone">
          <div className="grid max-w-md gap-2 sm:grid-cols-2">
            <Input value={v.phone} onChange={set("phone")} placeholder="Work Phone" inputMode="tel" maxLength={20} />
            <Input value={v.mobile} onChange={set("mobile")} placeholder="Mobile" inputMode="tel" maxLength={20} />
          </div>
        </Row>

        <nav className="mt-4 flex gap-6 border-b border-[#ebeaf2]">
          {TABS.map(([k, l]) => (
            <button key={k} type="button" onClick={() => setTab(k)}
              className={cn("-mb-px border-b-2 px-1 pb-2 text-[14px]", tab === k ? "border-[#408dfb] font-medium text-ink" : "border-transparent text-ink-soft hover:text-ink")}>{l}</button>
          ))}
        </nav>

        <div className="pt-3">
          {tab === "other" && (
            <>
              <Row label="GST Treatment" required>
                <Select value={v.gstTreatment} onChange={set("gstTreatment")} options={GST_TREATMENT_OPTIONS} className="max-w-md" />
              </Row>
              {registered && <Row label="GSTIN / UIN" required><Input value={v.gstin} onChange={set("gstin")} maxLength={15} className="max-w-md uppercase" />{err("gstin")}</Row>}
              {registered && <Row label="Business Legal Name"><Input value={v.legalName} onChange={set("legalName")} maxLength={150} className="max-w-md" /></Row>}
              {v.gstTreatment !== "overseas" && (
                <Row label="Source of Supply" required={registered}>
                  <Select value={v.sourceState} onChange={set("sourceState")} options={states} placeholder={registered ? "From the GSTIN" : "Select"} className="max-w-md" searchable />
                </Row>
              )}
              <Row label="PAN"><Input value={v.pan} onChange={set("pan")} maxLength={10} className="max-w-xs uppercase" placeholder={registered ? "From the GSTIN" : ""} />{err("pan")}</Row>
              <Row label="MSME Registered?"><Checkbox checked={v.msme} onChange={set("msme")} label="This vendor is MSME registered" /></Row>
              <Row label="Currency"><span className="block pt-2">INR- Indian Rupee</span></Row>
              <Row label="Payment Terms"><Select value={v.paymentTermsDays} onChange={set("paymentTermsDays")} options={TERMS.map(([value, label]) => ({ value, label }))} className="max-w-xs" /></Row>
              <Row label="TDS">
                <div className="grid max-w-md gap-2 sm:grid-cols-2">
                  <Input value={v.tdsSection} onChange={set("tdsSection")} placeholder="Section, e.g. 194C" maxLength={20} />
                  <Input type="number" min="0" max="30" step="0.01" value={v.tdsRate} onChange={set("tdsRate")} placeholder="Rate %" />
                </div>
              </Row>
            </>
          )}
          {tab === "address" && (
            <div className="grid gap-8 lg:grid-cols-2">
              <AddressBlock title="Billing Address" value={billing} onChange={setBilling} states={states} />
              <AddressBlock title="Shipping Address" value={shipping} onChange={setShipping} states={states}
                extra={<button type="button" onClick={() => setShipping(billing)} className="text-[13px] font-normal text-[#408dfb] hover:underline">( ↓ Copy billing address )</button>} />
            </div>
          )}
          {tab === "bank" && (
            <div className="max-w-xl">
              <Row label="Account Holder Name"><Input value={v.bankHolder} onChange={set("bankHolder")} maxLength={150} /></Row>
              <Row label="Bank Name"><Input value={v.bankName} onChange={set("bankName")} maxLength={150} /></Row>
              <Row label="Account Number"><Input value={v.bankAccount} onChange={set("bankAccount")} maxLength={30} inputMode="numeric" /></Row>
              <Row label="IFSC"><Input value={v.bankIfsc} onChange={set("bankIfsc")} maxLength={11} className="uppercase" /></Row>
            </div>
          )}
          {tab === "remarks" && (
            <Row label="Remarks"><Textarea value={v.remarks} onChange={set("remarks")} rows={4} maxLength={500} placeholder="For internal use" /></Row>
          )}
        </div>
      </div>
    </Dialog>
  );
}

/**
 * "+ New Vendor" under any provider dropdown, like Zoho: { list, footer, dialog }. list = the providers plus any added
 * here; pass footer to the Select and render dialog; onCreated gets the new provider (pick it in the form).
 */
export function useNewVendor({ vendors, states, onCreated }) {
  const [added, setAdded] = useState([]);
  const [open, setOpen] = useState(false);
  const list = useMemo(() => [...vendors, ...added.filter((a) => !vendors.some((x) => String(x.id) === String(a.id)))], [vendors, added]);
  const footer = { label: "New Vendor", onClick: () => setOpen(true) };
  const dialog = open ? (
    <NewVendorDialog open onClose={() => setOpen(false)} states={states}
      onCreated={(vd) => { setAdded((l) => [...l, vd]); onCreated?.(vd); }} />
  ) : null;
  return { list, footer, dialog };
}
