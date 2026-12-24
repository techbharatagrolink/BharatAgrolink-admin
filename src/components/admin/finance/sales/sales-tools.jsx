"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Mail, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { AddressBlock, EMPTY_ADDRESS, GST_TREATMENT_OPTIONS, Row, SALUTATIONS, TERMS, addressText } from "@/components/admin/finance/purchases/vendor-dialog";
import { addCommentAction, refundReceiptAction, saveCustomerAction, sendSalesDocAction } from "@/lib/actions/admin/finance-sales";

/* Zoho Sales tools: customer form, comments & history, send by email, refund. */

const today = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
const tool = "inline-flex h-10 items-center gap-1.5 border-r border-[#ebeaf2] px-4 text-[13px] text-ink hover:bg-[#f2f3f7]";

function Err({ errors, name }) {
  return errors?.[name] ? <span className="mt-1 block text-xs text-danger-ink">{errors[name]}</span> : null;
}

/** A saved address text back into the form: the whole text goes in Street 1 (the books keep one text block). */
const addressFrom = (text) => ({ ...EMPTY_ADDRESS, street1: text ?? "" });

/**
 * Zoho's New Customer: Customer Type, Primary Contact (salutation, first / last name), Company Name, Display Name,
 * Email, Work Phone / Mobile, then tabs Other Details (GST treatment, GSTIN, place of supply, PAN, opening balance,
 * payment terms), Address (billing + shipping with "Copy billing address") and Remarks.
 * A marketplace seller's details come from its seller profile: only the payment terms change here.
 */
export function CustomerForm({ customer = null, states }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState({});
  const [tab, setTab] = useState("other");
  const seller = !!customer?.sellerId;
  const opts = states.map((x) => ({ value: x.code, label: `[${x.code}] - ${x.name}` }));
  const stateName = (code) => states.find((x) => x.code === code)?.name ?? code;
  const [v, setV] = useState({
    customerType: customer?.customerType ?? "business", salutation: customer?.salutation ?? "", firstName: customer?.firstName ?? "",
    lastName: customer?.lastName ?? "", companyName: customer?.companyName ?? "", name: customer?.name ?? "", email: customer?.email ?? "",
    phone: customer?.phone ?? "", mobile: customer?.mobile ?? "",
    gstTreatment: customer?.gstTreatment ?? (customer?.gstin ? "registered_regular" : customer ? "unregistered" : "registered_regular"),
    gstin: customer?.gstin ?? "", state: customer?.state ?? "", pan: customer?.pan ?? "",
    openingBalance: customer?.openingBalance ? String(customer.openingBalance) : "", paymentTermsDays: String(customer?.paymentTermsDays ?? 0), remarks: customer?.remarks ?? "",
  });
  const [billing, setBilling] = useState(() => addressFrom(customer?.address));
  const [shipping, setShipping] = useState(() => addressFrom(customer?.shippingAddress));
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  const registered = ["registered_regular", "registered_composition", "sez"].includes(v.gstTreatment);
  const person = [v.firstName, v.lastName].filter(Boolean).join(" ");
  const suggestions = [...new Set([v.companyName, [v.salutation, person].filter(Boolean).join(" "), person].filter((x) => x && x.trim()))];
  const terms = TERMS.some(([d]) => d === v.paymentTermsDays) ? TERMS : [...TERMS, [v.paymentTermsDays, `Net ${v.paymentTermsDays}`]];
  // a saved address is one text block: keep it as typed unless the parts were filled
  const text = (a) => (a.attention || a.street2 || a.city || a.state || a.pin || a.phone ? addressText(a, stateName) : a.street1.trim());

  const submit = (e) => {
    e.preventDefault();
    const body = seller ? { paymentTermsDays: Number(v.paymentTermsDays) } : {
      name: v.name.trim(), customerType: v.customerType, salutation: v.salutation || null, firstName: v.firstName || null, lastName: v.lastName || null,
      companyName: v.companyName || null, email: v.email, phone: v.phone || null, mobile: v.mobile || null, gstTreatment: v.gstTreatment,
      gstin: registered ? v.gstin || null : null, state: v.gstTreatment === "overseas" ? null : v.state || null, pan: v.pan || null,
      openingBalance: Number(v.openingBalance) || 0, paymentTermsDays: Number(v.paymentTermsDays) || 0,
      address: text(billing) || null, shippingAddress: text(shipping) || null, remarks: v.remarks || null,
    };
    if (!seller && !body.name) { setErrors({ name: "Enter the display name." }); return; }
    start(async () => {
      const r = await saveCustomerAction(customer?.id ?? null, body);
      if (!r.ok) {
        setErrors(r.fieldErrors ?? {}); notify({ tone: "error", message: r.message });
        if (r.fieldErrors?.gstin || r.fieldErrors?.pan || r.fieldErrors?.openingBalance) setTab("other");
        return;
      }
      notify({ tone: "success", message: "Customer saved." });
      router.push(`/admin/accounts/sales/customers/${r.data.id}`);
    });
  };
  const err = (k) => <Err errors={errors} name={k} />;
  const CTABS = [["other", "Other Details"], ["address", "Address"], ["remarks", "Remarks"]];

  return (
    <form onSubmit={submit} className="max-w-4xl text-[13px]">
      {seller && <p className="mb-3 rounded bg-[#eaf2fe] px-3 py-2 text-sm text-ink">This customer is a marketplace seller: name, GSTIN, state and contact come from the seller profile. Only the payment terms are kept here.</p>}
      <fieldset disabled={seller} className="contents">
        <Row label="Customer Type">
          <div className="flex gap-5 pt-2">
            {[["business", "Business"], ["individual", "Individual"]].map(([k, l]) => (
              <label key={k} className="inline-flex items-center gap-1.5"><input type="radio" name="customerType" checked={v.customerType === k} onChange={() => set("customerType")(k)} /> {l}</label>
            ))}
          </div>
        </Row>
        <Row label="Primary Contact">
          <div className="grid max-w-2xl gap-2 sm:grid-cols-[130px_1fr_1fr]">
            <Select value={v.salutation} onChange={set("salutation")} options={SALUTATIONS} placeholder="Salutation" disabled={seller} />
            <Input value={v.firstName} onChange={set("firstName")} placeholder="First Name" maxLength={80} />
            <Input value={v.lastName} onChange={set("lastName")} placeholder="Last Name" maxLength={80} />
          </div>
        </Row>
        <Row label="Company Name"><Input value={v.companyName} onChange={set("companyName")} maxLength={150} className="max-w-md" /></Row>
        <Row label="Display Name" required>
          <Input value={v.name} onChange={set("name")} list="customer-display-names" placeholder="Select or type to add" maxLength={150} className="max-w-md" />
          <datalist id="customer-display-names">{suggestions.map((x) => <option key={x} value={x} />)}</datalist>
          {err("name")}
        </Row>
        <Row label="Email Address"><Input type="email" value={v.email} onChange={set("email")} maxLength={150} className="max-w-md" />{err("email")}</Row>
        <Row label="Phone">
          <div className="grid max-w-md gap-2 sm:grid-cols-2">
            <Input value={v.phone} onChange={set("phone")} placeholder="Work Phone" inputMode="tel" maxLength={20} />
            <Input value={v.mobile} onChange={set("mobile")} placeholder="Mobile" inputMode="tel" maxLength={20} />
          </div>
        </Row>
      </fieldset>

      <nav className="mt-4 flex gap-6 border-b border-[#ebeaf2]">
        {CTABS.map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)}
            className={`-mb-px border-b-2 px-1 pb-2 text-[14px] ${tab === k ? "border-[#408dfb] font-medium text-ink" : "border-transparent text-ink-soft hover:text-ink"}`}>{l}</button>
        ))}
      </nav>

      <div className="pt-3">
        {tab === "other" && (
          <>
            <fieldset disabled={seller} className="contents">
              <Row label="GST Treatment" required><Select value={v.gstTreatment} onChange={set("gstTreatment")} options={GST_TREATMENT_OPTIONS} className="max-w-md" disabled={seller} /></Row>
              {registered && <Row label="GSTIN / UIN" required><Input value={v.gstin} onChange={set("gstin")} maxLength={15} className="max-w-md uppercase" />{err("gstin")}</Row>}
              {v.gstTreatment !== "overseas" && (
                <Row label="Place of Supply" required={registered}>
                  <Select value={v.state} onChange={set("state")} options={opts} placeholder={registered ? "From the GSTIN" : "Select"} className="max-w-md" searchable disabled={seller} />
                </Row>
              )}
              <Row label="PAN"><Input value={v.pan} onChange={set("pan")} maxLength={10} className="max-w-xs uppercase" />{err("pan")}</Row>
              <Row label="Currency"><span className="block pt-2">INR- Indian Rupee</span></Row>
              <Row label="Opening Balance" info="What this customer already owed on 1 Apr 2026, before these books. Shown on the statement and in the balance.">
                <div className="flex max-w-xs items-center"><span className="rounded-l border border-r-0 border-[#d6d6e0] bg-[#f7f7fa] px-2 py-2">INR</span>
                  <Input type="number" step="0.01" value={v.openingBalance} onChange={set("openingBalance")} className="rounded-l-none" /></div>
                {err("openingBalance")}
              </Row>
            </fieldset>
            <Row label="Payment Terms"><Select value={v.paymentTermsDays} onChange={set("paymentTermsDays")} options={terms.map(([value, label]) => ({ value, label }))} className="max-w-xs" /></Row>
          </>
        )}
        {tab === "address" && (
          <fieldset disabled={seller} className="grid gap-8 lg:grid-cols-2">
            <AddressBlock title="Billing Address" value={billing} onChange={setBilling} states={opts} />
            <AddressBlock title="Shipping Address" value={shipping} onChange={setShipping} states={opts}
              extra={!seller && <button type="button" onClick={() => setShipping(billing)} className="text-[13px] font-normal text-[#408dfb] hover:underline">( ↓ Copy billing address )</button>} />
          </fieldset>
        )}
        {tab === "remarks" && (
          <fieldset disabled={seller}><Row label="Remarks"><Textarea value={v.remarks} onChange={set("remarks")} rows={4} maxLength={1000} placeholder="For internal use" /></Row></fieldset>
        )}
      </div>

      <div className="mt-4 flex gap-2 border-t border-line pt-4">
        <Button type="submit" variant="primary" loading={pending}>Save</Button>
        <Button type="button" variant="secondary" onClick={() => router.back()}>Cancel</Button>
      </div>
    </form>
  );
}

/** Zoho "Comments & History": add a comment; the list (comments + what happened) comes from the server. */
export function CommentsHistory({ kind, id, events }) {
  const router = useRouter();
  const { notify } = useToast();
  const [body, setBody] = useState("");
  const [pending, start] = useTransition();
  return (
    <div>
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await addCommentAction(kind, id, body);
          if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
          setBody("");
          router.refresh();
        });
      }}>
        <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={2} maxLength={2000} placeholder="Write a comment for your team" className="flex-1" />
        <Button type="submit" size="sm" loading={pending} disabled={!body.trim()}>Add Comment</Button>
      </form>
      <ul className="mt-4 space-y-3">
        {events.length === 0 && <li className="text-sm text-ink-muted">No comments or history yet.</li>}
        {events.map((e, i) => (
          <li key={i} className="flex gap-3 border-l-2 border-[#dbe7fb] pl-3 text-sm">
            <div className="flex-1">
              <div className={e.kind === "comment" ? "whitespace-pre-wrap text-ink" : "text-ink"}>{e.kind === "comment" ? e.text : <span className="font-medium">{e.text}</span>}</div>
              {e.reason && <div className="text-xs text-ink-soft">Reason: {e.reason}</div>}
              <div className="text-xs text-ink-soft">{e.by || "System"} · {String(e.at ?? "").replace("T", " ").slice(0, 16)}</div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Toolbar "Send": email the invoice / receipt to the customer. */
export function SendButton({ kind, id, to: defaultTo, no }) {
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ to: defaultTo ?? "", subject: `${kind === "sales_receipt" ? "Payment Receipt" : "Invoice"} ${no} from Bharat Agrolink`, message: "" });
  const [pending, start] = useTransition();
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  return (
    <>
      <button type="button" className={tool} onClick={() => setOpen(true)}><Mail className="size-3.5" />Send</button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Email ${no}`} description="The customer gets the same page as View PDF, with your message on top.">
        <form className="grid gap-3" onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await sendSalesDocAction(kind, id, { to: v.to, subject: v.subject || undefined, message: v.message || undefined });
            if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
            notify({ tone: "success", message: `Sent to ${r.data.to}.` });
            setOpen(false);
            router.refresh();
          });
        }}>
          <label className="text-xs text-ink-muted">To<Input type="email" required value={v.to} onChange={set("to")} className="mt-1" /></label>
          <label className="text-xs text-ink-muted">Subject<Input value={v.subject} onChange={set("subject")} maxLength={200} className="mt-1" /></label>
          <label className="text-xs text-ink-muted">Message<Textarea value={v.message} onChange={set("message")} rows={4} maxLength={2000} className="mt-1" placeholder="Dear customer, please find your document below." /></label>
          <div className="flex gap-2"><Button type="submit" variant="primary" loading={pending}>Send</Button><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button></div>
        </form>
      </Dialog>
    </>
  );
}

const DEPOSITS = [
  { value: "1101", label: "HDFC Bank (1101)" }, { value: "1102", label: "RazorpayX (1102)" },
  { value: "1110", label: "Company Cash (1110)" }, { value: "1210", label: "Razorpay settlement receivable (1210)" },
];

/** Toolbar "Refund": money paid back to the customer against this payment. */
export function RefundButton({ id, max, depositCode }) {
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState({});
  const [v, setV] = useState({ date: today(), amount: String(max ?? ""), mode: "Bank Transfer", reference: "", depositCode: depositCode ?? "1101", notes: "" });
  const [pending, start] = useTransition();
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  return (
    <>
      <button type="button" className={tool} onClick={() => setOpen(true)} disabled={!(max > 0)} title={max > 0 ? undefined : "Nothing left to refund"}><RotateCcw className="size-3.5" />Refund</button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Refund" description={`Up to ₹${max} can be refunded on this payment. Posts Dr Sundry Debtors / Cr the account the money leaves; the invoice is due again by that much.`}>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await refundReceiptAction(id, { ...v, amount: Number(v.amount), reference: v.reference || undefined, notes: v.notes || undefined });
            if (!r.ok) { setErrors(r.fieldErrors ?? {}); notify({ tone: "error", message: r.message }); return; }
            notify({ tone: "success", message: "Refund recorded and posted." });
            setOpen(false);
            router.refresh();
          });
        }}>
          <label className="text-xs text-ink-muted">Refunded On<Input type="date" required value={v.date} onChange={set("date")} className="mt-1" /></label>
          <label className="text-xs text-ink-muted">Amount (₹)<Input type="number" step="0.01" min="0.01" max={max} required value={v.amount} onChange={set("amount")} className="mt-1" /><Err errors={errors} name="amount" /></label>
          <label className="text-xs text-ink-muted">Payment Mode<Select value={v.mode} onChange={set("mode")} className="mt-1" options={["Bank Transfer", "UPI", "NEFT", "IMPS", "Cash", "Cheque"].map((x) => ({ value: x, label: x }))} /></label>
          <label className="text-xs text-ink-muted">From Account<Select value={v.depositCode} onChange={set("depositCode")} className="mt-1" options={DEPOSITS} /></label>
          <label className="text-xs text-ink-muted sm:col-span-2">Reference# (UTR)<Input value={v.reference} onChange={set("reference")} maxLength={80} className="mt-1" /></label>
          <label className="text-xs text-ink-muted sm:col-span-2">Description<Textarea value={v.notes} onChange={set("notes")} rows={2} maxLength={500} className="mt-1" /></label>
          <div className="flex gap-2 sm:col-span-2"><Button type="submit" variant="primary" loading={pending}>Save</Button><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button></div>
        </form>
      </Dialog>
    </>
  );
}
