"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Mail, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { addCommentAction, refundReceiptAction, saveCustomerAction, sendSalesDocAction } from "@/lib/actions/admin/finance-sales";

/* Zoho Sales tools: customer form, comments & history, send by email, refund. */

const today = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
const tool = "inline-flex h-10 items-center gap-1.5 border-r border-[#ebeaf2] px-4 text-[13px] text-ink hover:bg-[#f2f3f7]";

function Err({ errors, name }) {
  return errors?.[name] ? <span className="mt-1 block text-xs text-danger-ink">{errors[name]}</span> : null;
}

/** New / edit customer. A marketplace seller's details come from its seller profile: only the payment terms change here. */
export function CustomerForm({ customer = null, states }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState({});
  const seller = !!customer?.sellerId;
  const [v, setV] = useState({
    name: customer?.name ?? "", gstin: customer?.gstin ?? "", state: customer?.state ?? "", email: customer?.email ?? "",
    phone: customer?.phone ?? "", address: customer?.address ?? "", paymentTermsDays: String(customer?.paymentTermsDays ?? 0),
  });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const submit = (e) => {
    e.preventDefault();
    start(async () => {
      const body = seller ? { paymentTermsDays: Number(v.paymentTermsDays) } : { ...v, state: v.state || null, paymentTermsDays: Number(v.paymentTermsDays) };
      const r = await saveCustomerAction(customer?.id ?? null, body);
      if (!r.ok) { setErrors(r.fieldErrors ?? {}); notify({ tone: "error", message: r.message }); return; }
      notify({ tone: "success", message: "Customer saved." });
      router.push(`/admin/accounts/sales/customers/${r.data.id}`);
    });
  };
  const row = "grid items-start gap-2 sm:grid-cols-[200px_1fr] py-2";
  const lab = "pt-2 text-sm text-ink";
  return (
    <form onSubmit={submit} className="max-w-3xl">
      {seller && <p className="mb-3 rounded bg-[#eaf2fe] px-3 py-2 text-sm text-ink">This customer is a marketplace seller: name, GSTIN, state and contact come from the seller profile. Only the payment terms are kept here.</p>}
      <div className={row}><span className={`${lab} text-[#d6475d]`}>Display Name*</span><div><Input value={v.name} onChange={set("name")} required disabled={seller} /><Err errors={errors} name="name" /></div></div>
      <div className={row}><span className={lab}>GSTIN</span><div><Input value={v.gstin} onChange={set("gstin")} maxLength={15} disabled={seller} placeholder="15 characters" /><Err errors={errors} name="gstin" /></div></div>
      <div className={row}><span className={lab}>Place of Supply</span>
        <Select value={v.state} onChange={set("state")} disabled={seller} placeholder="From the GSTIN" options={states.map((s) => ({ value: s.code, label: `[${s.code}] - ${s.name}` }))} /></div>
      <div className={row}><span className={lab}>Email Address</span><div><Input type="email" value={v.email} onChange={set("email")} disabled={seller} /><Err errors={errors} name="email" /></div></div>
      <div className={row}><span className={lab}>Phone</span><Input value={v.phone} onChange={set("phone")} disabled={seller} /></div>
      <div className={row}><span className={lab}>Billing Address</span><Textarea value={v.address} onChange={set("address")} rows={3} disabled={seller} /></div>
      <div className={row}><span className={lab}>Payment Terms (days)</span><Input type="number" min="0" max="365" value={v.paymentTermsDays} onChange={set("paymentTermsDays")} className="w-32" /></div>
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
