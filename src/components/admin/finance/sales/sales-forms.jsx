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

/** "Due on Receipt", "Net 15" ... : days after the invoice date; "custom" keeps the due date typed in. */
const TERMS = [["0", "Due on Receipt"], ["15", "Net 15"], ["30", "Net 30"], ["45", "Net 45"], ["60", "Net 60"], ["custom", "Custom"]];
const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const daysBetween = (a, b) => Math.round((new Date(`${b}T00:00:00Z`) - new Date(`${a}T00:00:00Z`)) / 86400000);
const money2 = (n) => (Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** One Zoho form row: label on the left (red with * when required), the field on the right. */
function ZRow({ label, required, children, className }) {
  return (
    <div className={`grid items-start gap-2 py-2 sm:grid-cols-[180px_1fr] ${className ?? ""}`}>
      <span className={`pt-2 text-[14px] ${required ? "text-[#d6475d]" : "text-ink"}`}>{label}{required ? "*" : ""}</span>
      <div>{children}</div>
    </div>
  );
}

/**
 * Offline ad invoice (or credit note), laid out like Zoho Books' New / Edit Invoice: customer with its billing address
 * and GST details, place of supply, invoice#, dates and terms, the item table (item, quantity, rate, tax, amount) with
 * Tax Exclusive / Inclusive, customer notes and the totals. IGST or CGST + SGST follow the place of supply.
 * initial = values to start from (Clone / Edit); editId = the document being edited (Save changes instead of a new one).
 */
export function AdInvoiceForm({ customers, states, docType = "invoice", base, initial = null, editId = null }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState({});
  const [v, setV] = useState(() => {
    const s = { customerId: "", customerName: "", placeOfSupply: "", date: today(), dueDate: "", terms: "0", description: "Banner advertisement", qty: "1", rate: "",
      gstRate: "18", taxMode: "exclusive", refDocNo: "", notes: "", docNo: "", reason: "", ...(initial ?? {}) };
    if (initial?.taxable && !initial.rate) s.rate = String(initial.taxable);
    if (s.dueDate && s.date) {
      const d = daysBetween(s.date, s.dueDate);
      s.terms = TERMS.some(([k]) => k === String(d)) ? String(d) : "custom";
    }
    return s;
  });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const cust = customers.find((c) => String(c.id) === v.customerId);
  const pickCustomer = (e) => {
    const id = e.target.value;
    const c = customers.find((x) => String(x.id) === id);
    setV((s) => ({ ...s, customerId: id, terms: c && TERMS.some(([k]) => k === String(c.termsDays ?? 0)) ? String(c.termsDays ?? 0) : s.terms }));
  };
  const pos = v.placeOfSupply || cust?.state || "MP";
  const rate = Number(v.gstRate) || 0;
  const amount = r2((Number(v.qty) || 0) * (Number(v.rate) || 0));
  const taxable = v.taxMode === "inclusive" ? r2(amount / (1 + rate / 100)) : amount;
  const gst = r2(taxable * rate / 100);
  const total = r2(taxable + gst);
  const due = v.terms === "custom" ? v.dueDate || v.date : addDays(v.date, Number(v.terms) || 0);
  const isCredit = docType === "credit_note";
  const label = isCredit ? "Credit Note" : "Invoice";

  const submit = (e) => {
    e.preventDefault();
    if (!(taxable > 0)) { setErrors({ taxable: "Enter the quantity and rate." }); return; }
    start(async () => {
      const body = {
        docType, customerId: v.customerId ? Number(v.customerId) : null, customerName: v.customerId ? null : v.customerName,
        placeOfSupply: v.placeOfSupply || null, date: v.date, dueDate: due, taxable, gstRate: rate,
        description: v.description, refDocNo: v.refDocNo || null, notes: v.notes || null,
      };
      if (editId) delete body.docType;
      if (editId) { delete body.customerName; delete body.refDocNo; }
      const r = editId
        ? await updateSalesDocAction(editId, { ...body, docNo: v.docNo || null, reason: v.reason || null })
        : await createSalesDocAction({ ...body, docNo: v.docNo || undefined });
      if (!r.ok) { setErrors(r.fieldErrors ?? {}); notify({ tone: "error", message: r.message }); return; }
      notify({ tone: "success", message: editId ? `${r.data.no} saved; its entry was re-posted.` : `${r.data.no} saved and posted.` });
      router.push(`${base}/${r.data.id}`);
    });
  };

  const th = "px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6c718a]";
  return (
    <form onSubmit={submit} className="text-[14px]">
      <div className="-mx-4 -mt-4 bg-[#f9f9fb] px-6 py-4">
        <ZRow label="Customer Name" required>
          <Select value={v.customerId} onChange={pickCustomer} placeholder="New customer (type the name below)" className="max-w-xl" searchable
            options={customers.map((c) => ({ value: String(c.id), label: `${c.name}${c.gstin ? ` (${c.gstin})` : ""}` }))} />
          <Err errors={errors} name="customerId" />
          {!v.customerId && <Input value={v.customerName} onChange={set("customerName")} className="mt-2 max-w-xl" placeholder="Customer name" required disabled={!!editId} />}
          {cust && (
            <div className="mt-3 grid max-w-3xl gap-6 sm:grid-cols-2">
              <div>
                <div className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#6c718a]">Billing Address</div>
                <p className="mt-1 whitespace-pre-line text-[13px] text-ink">{cust.address || "No billing address"}</p>
              </div>
              <div>
                <div className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#6c718a]">Billing Recipient GST Details</div>
                <p className="mt-1 text-[13px] text-ink">GST Treatment: {cust.gstin ? "Registered Business - Regular" : "Unregistered Business / Consumer"}</p>
                {cust.gstin && <p className="text-[13px] text-ink">GSTIN: {cust.gstin}</p>}
              </div>
            </div>
          )}
        </ZRow>
        <ZRow label="Place of Supply" required>
          <Select value={v.placeOfSupply} onChange={set("placeOfSupply")} placeholder={`From the customer (${cust?.state ?? "MP"})`} className="max-w-sm"
            options={states.map((s) => ({ value: s.code, label: `[${s.code}] - ${s.name}` }))} />
        </ZRow>
      </div>

      <div className="mt-4 max-w-4xl">
        <ZRow label={`${label}#`} required={!!editId}>
          <Input value={v.docNo} onChange={set("docNo")} className="max-w-sm" placeholder={editId ? "" : "Next number (automatic)"} />
          <Err errors={errors} name="docNo" />
        </ZRow>
        {isCredit && (
          <ZRow label="Invoice#"><Input value={v.refDocNo} onChange={set("refDocNo")} className="max-w-sm" placeholder="BAL/AD/26-27/001" disabled={!!editId} /></ZRow>
        )}
        <div className="grid gap-x-6 sm:grid-cols-[1fr_auto_auto]">
          <ZRow label={`${label} Date`} required>
            <Input type="date" value={v.date} onChange={set("date")} className="max-w-sm" required /><Err errors={errors} name="date" />
          </ZRow>
          {!isCredit && (
            <>
              <label className="flex items-center gap-2 py-2 text-[14px]">Terms
                <Select value={v.terms} onChange={set("terms")} className="w-40" options={TERMS.map(([value, l]) => ({ value, label: l }))} />
              </label>
              <label className="flex items-center gap-2 py-2 text-[14px]">Due Date
                <Input type="date" value={due} onChange={(e) => setV((s) => ({ ...s, terms: "custom", dueDate: e.target.value }))} className="w-44" />
              </label>
            </>
          )}
        </div>
      </div>

      <div className="mt-4 border-t border-[#ebeaf2] pt-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[15px] font-medium text-ink">Item Table</h3>
          <Select value={v.taxMode} onChange={set("taxMode")} className="w-40" options={[{ value: "exclusive", label: "Tax Exclusive" }, { value: "inclusive", label: "Tax Inclusive" }]} />
        </div>
        <div className="overflow-x-auto rounded-md border border-[#ebeaf2]">
          <table className="w-full min-w-[760px]">
            <thead className="border-b border-[#ebeaf2] bg-[#f9f9fb]">
              <tr><th className={th}>Item Details</th><th className={`${th} text-right`}>Quantity</th><th className={`${th} text-right`}>Rate</th><th className={th}>Tax</th><th className={`${th} text-right`}>Amount</th></tr>
            </thead>
            <tbody>
              <tr>
                <td className="px-3 py-2 align-top">
                  <Input value={v.description} onChange={set("description")} placeholder="Type the item" />
                  <div className="mt-1 text-[11px] uppercase text-[#6c718a]">Service · SAC: 998365</div>
                </td>
                <td className="w-28 px-3 py-2 align-top"><Input type="number" min="0.01" step="0.01" value={v.qty} onChange={set("qty")} className="text-right" /></td>
                <td className="w-36 px-3 py-2 align-top"><Input type="number" min="0" step="0.01" value={v.rate} onChange={set("rate")} className="text-right" required /></td>
                <td className="w-44 px-3 py-2 align-top">
                  <Select value={v.gstRate} onChange={set("gstRate")} options={["0", "5", "12", "18", "28"].map((x) => ({ value: x, label: `${pos === "MP" ? "GST" : "IGST"}${x} [${x}%]` }))} />
                </td>
                <td className="w-32 px-3 py-2 text-right align-top tabular-nums">{money2(amount)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <Err errors={errors} name="taxable" />
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_380px]">
        <label className="block text-[14px] text-ink">Customer Notes
          <Textarea value={v.notes} onChange={set("notes")} rows={3} className="mt-1" placeholder="Will be displayed on the invoice" />
        </label>
        <div className="rounded-md bg-[#f9f9fb] p-4 text-[14px]">
          <div className="flex justify-between py-1"><span>Sub Total{v.taxMode === "inclusive" ? " (Tax Inclusive)" : ""}</span><span className="tabular-nums">{money2(v.taxMode === "inclusive" ? amount : taxable)}</span></div>
          {pos === "MP" ? (
            <>
              <div className="flex justify-between py-1 text-ink-soft"><span>CGST{rate / 2} [{rate / 2}%]</span><span className="tabular-nums">{money2(r2(gst / 2))}</span></div>
              <div className="flex justify-between py-1 text-ink-soft"><span>SGST{rate / 2} [{rate / 2}%]</span><span className="tabular-nums">{money2(r2(gst - r2(gst / 2)))}</span></div>
            </>
          ) : <div className="flex justify-between py-1 text-ink-soft"><span>IGST{rate} [{rate}%]</span><span className="tabular-nums">{money2(gst)}</span></div>}
          <div className="mt-2 flex justify-between border-t border-[#ebeaf2] pt-2 text-[15px] font-semibold"><span>Total ( ₹ )</span><span className="tabular-nums">{money2(total)}</span></div>
          {v.taxMode === "inclusive" && <p className="mt-1 text-[12px] text-ink-muted">Amount before GST ₹{money2(taxable)}.</p>}
        </div>
      </div>

      {editId && (
        <div className="mt-4 max-w-4xl">
          <ZRow label="Reason for change"><Input value={v.reason} onChange={set("reason")} className="max-w-xl" placeholder="e.g. wrong amount" /></ZRow>
        </div>
      )}

      <div className="sticky bottom-0 -mx-4 -mb-4 mt-6 flex items-center justify-between border-t border-[#ebeaf2] bg-white px-6 py-3">
        <div className="flex gap-2">
          <Button type="submit" variant="primary" loading={pending}>Save</Button>
          <Button type="button" variant="secondary" onClick={() => router.back()}>Cancel</Button>
        </div>
        <div className="text-right text-[13px]">
          <div>Total Amount: <b>₹ {money2(total)}</b></div>
          <div className="text-ink-muted">Total Quantity: {Number(v.qty) || 0}</div>
        </div>
      </div>
    </form>
  );
}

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
