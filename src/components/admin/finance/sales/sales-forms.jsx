"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { createReceiptAction, createSalesDocAction, runSalesAction, updateReceiptAction, updateSalesDocAction, voidSalesAction } from "@/lib/actions/admin/finance-sales";

/* Accounts > Sales client parts. The API posts every entry; these forms only cover what happens outside the app. */

const today = () => new Date().toISOString().slice(0, 10);
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;

function Err({ errors, name }) {
  return errors?.[name] ? <span className="mt-1 block text-xs text-danger-ink">{errors[name]}</span> : null;
}

/** Offline ad invoice (or credit note): customer, amount before GST, GST rate; IGST or CGST+SGST from the customer's state. */
/** initial = values to start from (Clone / Edit); editId = the document being edited (Save changes instead of a new one). */
export function AdInvoiceForm({ customers, states, docType = "invoice", base, initial = null, editId = null }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState({});
  const [v, setV] = useState({ customerId: "", customerName: "", placeOfSupply: "", date: today(), taxable: "", gstRate: "18", description: "Banner advertisement", refDocNo: "", notes: "", docNo: "", reason: "", ...(initial ?? {}) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const cust = customers.find((c) => String(c.id) === v.customerId);
  const pos = v.placeOfSupply || cust?.state || "MP";
  const gst = r2((Number(v.taxable) || 0) * (Number(v.gstRate) || 0) / 100);
  const submit = (e) => {
    e.preventDefault();
    start(async () => {
      const body = {
        docType, customerId: v.customerId ? Number(v.customerId) : null, customerName: v.customerId ? null : v.customerName,
        placeOfSupply: v.placeOfSupply || null, date: v.date, taxable: Number(v.taxable), gstRate: Number(v.gstRate),
        description: v.description, refDocNo: v.refDocNo || null, notes: v.notes || null,
      };
      const r = editId
        ? await updateSalesDocAction(editId, { ...body, docNo: v.docNo || null, reason: v.reason || null })
        : await createSalesDocAction(body);
      if (!r.ok) { setErrors(r.fieldErrors ?? {}); notify({ tone: "error", message: r.message }); return; }
      notify({ tone: "success", message: editId ? `${r.data.no} saved; its entry was re-posted.` : `${r.data.no} saved and posted.` });
      router.push(`${base}/${r.data.id}`);
    });
  };
  return (
    <form onSubmit={submit} className="grid max-w-3xl gap-3 sm:grid-cols-2">
      <label className="text-xs text-ink-muted sm:col-span-2">Customer
        <Select value={v.customerId} onChange={set("customerId")} placeholder="New customer (type the name below)" className="mt-1"
          options={customers.map((c) => ({ value: String(c.id), label: `${c.name}${c.gstin ? ` (${c.gstin})` : ""}` }))} />
        <Err errors={errors} name="customerId" />
      </label>
      {!v.customerId && (
        <label className="text-xs text-ink-muted sm:col-span-2">Customer name
          <Input value={v.customerName} onChange={set("customerName")} className="mt-1" required />
        </label>
      )}
      <label className="text-xs text-ink-muted">Place of supply
        <Select value={v.placeOfSupply} onChange={set("placeOfSupply")} placeholder={`From the customer (${cust?.state ?? "MP"})`} className="mt-1"
          options={states.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` }))} />
      </label>
      <label className="text-xs text-ink-muted">{docType === "credit_note" ? "Credit note date" : "Invoice date"}
        <Input type="date" value={v.date} onChange={set("date")} className="mt-1" required /><Err errors={errors} name="date" />
      </label>
      <label className="text-xs text-ink-muted">Amount before GST (₹)
        <Input type="number" min="0.01" step="0.01" value={v.taxable} onChange={set("taxable")} className="mt-1" required /><Err errors={errors} name="taxable" />
      </label>
      <label className="text-xs text-ink-muted">GST %
        <Select value={v.gstRate} onChange={set("gstRate")} className="mt-1" options={["0", "5", "12", "18", "28"].map((x) => ({ value: x, label: `${x}%` }))} />
      </label>
      <label className="text-xs text-ink-muted sm:col-span-2">Description<Input value={v.description} onChange={set("description")} className="mt-1" /></label>
      {docType === "credit_note" && (
        <label className="text-xs text-ink-muted sm:col-span-2">Against invoice#<Input value={v.refDocNo} onChange={set("refDocNo")} className="mt-1" placeholder="BAL/AD/26-27/001" /></label>
      )}
      <label className="text-xs text-ink-muted sm:col-span-2">Notes<Textarea value={v.notes} onChange={set("notes")} rows={2} className="mt-1" /></label>
      {editId && (
        <>
          <label className="text-xs text-ink-muted">{docType === "credit_note" ? "Credit note#" : "Invoice#"}<Input value={v.docNo} onChange={set("docNo")} className="mt-1" /><Err errors={errors} name="docNo" /></label>
          <label className="text-xs text-ink-muted">Reason for change<Input value={v.reason} onChange={set("reason")} className="mt-1" placeholder="e.g. wrong amount" /></label>
        </>
      )}
      <p className="text-sm text-ink-soft sm:col-span-2">
        {pos === "MP" ? `CGST ₹${r2(gst / 2)} + SGST ₹${r2(gst - r2(gst / 2))}` : `IGST ₹${gst}`} · Total ₹{r2((Number(v.taxable) || 0) + gst)}.
        Posts Dr Sundry Debtors / Cr Banner Advertising Income + output GST{docType === "credit_note" ? " (reversed for a credit note)" : ""}.
      </p>
      <div className="sm:col-span-2"><Button type="submit" variant="primary" loading={pending}>{editId ? "Save changes" : "Save & post"}</Button></div>
    </form>
  );
}

const DEPOSITS = [
  { value: "1101", label: "HDFC Bank (1101)" }, { value: "1102", label: "RazorpayX (1102)" },
  { value: "1110", label: "Company Cash (1110)" }, { value: "1210", label: "Razorpay settlement receivable (1210)" },
];

/** Money received against an ad invoice. Give the UTR / UPI ref: the bank line then matches this receipt by itself. */
export function ReceiptForm({ invoices, docId, initial = null, editId = null }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState({});
  const first = invoices.find((i) => String(i.id) === String(docId ?? ""));
  const [v, setV] = useState({ docId: docId ? String(docId) : "", date: today(), amount: first ? String(first.due) : "", mode: "UPI", reference: "", depositCode: "1101", notes: "", reason: "", ...(initial ?? {}) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const pickDoc = (e) => {
    const inv = invoices.find((i) => String(i.id) === e.target.value);
    setV((s) => ({ ...s, docId: e.target.value, amount: inv ? String(inv.due) : s.amount }));
  };
  const submit = (e) => {
    e.preventDefault();
    start(async () => {
      const r = editId
        ? await updateReceiptAction(editId, { date: v.date, amount: Number(v.amount), mode: v.mode, reference: v.reference || null, depositCode: v.depositCode, notes: v.notes || null, reason: v.reason || null })
        : await createReceiptAction({ ...v, docId: Number(v.docId) || null, amount: Number(v.amount) });
      if (!r.ok) { setErrors(r.fieldErrors ?? {}); notify({ tone: "error", message: r.message }); return; }
      notify({ tone: "success", message: editId ? "Payment saved; its entry was re-posted." : "Payment recorded and posted." });
      router.push(editId ? `/admin/accounts/sales/payments/${editId}` : "/admin/accounts/sales/payments");
    });
  };
  return (
    <form onSubmit={submit} className="grid max-w-3xl gap-3 sm:grid-cols-2">
      <label className="text-xs text-ink-muted sm:col-span-2">Invoice
        <Select value={v.docId} onChange={pickDoc} placeholder="Select an unpaid invoice" className="mt-1" required disabled={!!editId}
          options={invoices.map((i) => ({ value: String(i.id), label: `${i.no} · ${i.customer} · due ₹${i.due}` }))} />
        <Err errors={errors} name="docId" />
      </label>
      <label className="text-xs text-ink-muted">Date<Input type="date" value={v.date} onChange={set("date")} className="mt-1" required /></label>
      <label className="text-xs text-ink-muted">Amount (₹)<Input type="number" min="0.01" step="0.01" value={v.amount} onChange={set("amount")} className="mt-1" required /><Err errors={errors} name="amount" /></label>
      <label className="text-xs text-ink-muted">Mode<Select value={v.mode} onChange={set("mode")} className="mt-1" options={["UPI", "NEFT", "IMPS", "RTGS", "Cheque", "Cash"].map((x) => ({ value: x, label: x }))} /></label>
      <label className="text-xs text-ink-muted">Deposit to<Select value={v.depositCode} onChange={set("depositCode")} className="mt-1" options={DEPOSITS} /></label>
      <label className="text-xs text-ink-muted sm:col-span-2">UTR / UPI reference (matches the bank line)
        <Input value={v.reference} onChange={set("reference")} className="mt-1" placeholder="e.g. 631856473085" />
      </label>
      <label className="text-xs text-ink-muted sm:col-span-2">Notes<Textarea value={v.notes} onChange={set("notes")} rows={2} className="mt-1" /></label>
      {editId && <label className="text-xs text-ink-muted sm:col-span-2">Reason for change<Input value={v.reason} onChange={set("reason")} className="mt-1" /></label>}
      <div className="sm:col-span-2"><Button type="submit" variant="primary" loading={pending}>{editId ? "Save changes" : "Save & post"}</Button></div>
    </form>
  );
}

export function VoidSalesButton({ kind, id, label = "Void" }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [sure, setSure] = useState(false);
  if (!sure) return <Button size="sm" variant="secondary" onClick={() => setSure(true)}>{label}</Button>;
  return (
    <span className="inline-flex items-center gap-2 text-xs text-ink-soft">
      Reverse its entry?
      <Button size="sm" variant="danger" loading={pending} onClick={() => start(async () => {
        const r = await voidSalesAction(kind, id);
        if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
        notify({ tone: "success", message: "Voided; the entry was reversed." });
        router.refresh();
      })}>Yes, void</Button>
      <Button size="sm" variant="secondary" onClick={() => setSure(false)}>No</Button>
    </span>
  );
}

export function RunSalesButton() {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  return (
    <Button variant="secondary" loading={pending} onClick={() => start(async () => {
      const r = await runSalesAction();
      if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
      notify({ tone: "success", message: `Refreshed: ${r.data.balService?.invoices ?? 0} BAL service invoice(s), ${r.data.bannerAds?.documents ?? 0} ad document(s).` });
      router.refresh();
    })}>Refresh from payouts &amp; ads</Button>
  );
}
