"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { reconcileAction, transferAction, undoReconcileAction, unmatchBankLineAction } from "@/lib/actions/admin/finance-banking";

/* Zoho Banking tools: Unmatch, Reconcile, Undo reconciliation, Transfer to another account. */

export function UnmatchButton({ id }) {
  const router = useRouter();
  const { notify } = useToast();
  const [sure, setSure] = useState(false);
  const [pending, start] = useTransition();
  if (!sure) return <Button size="sm" variant="secondary" onClick={() => setSure(true)}>Unmatch</Button>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-xs text-ink-soft">
      The line lets go of this entry and is explained again (rule or Uncategorized).
      <Button size="sm" variant="danger" loading={pending} onClick={() => start(async () => {
        const r = await unmatchBankLineAction(id);
        if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
        notify({ tone: "success", message: "Unmatched." });
        setSure(false);
        router.refresh();
      })}>Yes, unmatch</Button>
      <Button size="sm" variant="secondary" onClick={() => setSure(false)}>No</Button>
    </span>
  );
}

export function ReconcileForm({ accountCode, to, statementClosing, canSave }) {
  const router = useRouter();
  const { notify } = useToast();
  const [closing, setClosing] = useState(statementClosing ?? "");
  const [notes, setNotes] = useState("");
  const [pending, start] = useTransition();
  return (
    <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await reconcileAction({ accountCode, to, statementClosing: Number(closing), notes: notes || undefined });
        if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
        notify({ tone: "success", message: `Reconciled up to ${to}.` });
        router.refresh();
      });
    }}>
      <label className="text-xs text-ink-muted">Closing balance on the statement (₹)
        <Input type="number" step="0.01" required value={closing} onChange={(e) => setClosing(e.target.value)} className="mt-1 w-52" />
      </label>
      <label className="text-xs text-ink-muted">Notes
        <Input value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-72" placeholder="Optional" />
      </label>
      <Button type="submit" variant="primary" loading={pending} disabled={!canSave}>Mark as Reconciled</Button>
    </form>
  );
}

export function UndoReconcileButton({ id }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  return (
    <Button size="sm" variant="secondary" loading={pending} onClick={() => start(async () => {
      const r = await undoReconcileAction(id);
      if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
      notify({ tone: "success", message: "Reconciliation undone; its lines are open again." });
      router.refresh();
    })}>Undo</Button>
  );
}

export function TransferForm({ accounts, fromCode, today }) {
  const router = useRouter();
  const { notify } = useToast();
  const opts = accounts.map((a) => ({ value: a.code, label: `${a.code} · ${a.name}` }));
  const [f, setF] = useState({ fromCode: fromCode ?? "1101", toCode: "", date: today, amount: "", reference: "", notes: "" });
  const [pending, start] = useTransition();
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <form className="grid max-w-xl gap-4" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await transferAction({ ...f, amount: Number(f.amount), reference: f.reference || undefined, notes: f.notes || undefined });
        if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
        notify({ tone: "success", message: `Transfer saved as ${r.data.journalNo}.` });
        router.push(`/admin/accounts/banking/${f.fromCode}`);
      });
    }}>
      <label className="text-sm text-ink">From Account*<Select required value={f.fromCode} onChange={set("fromCode")} options={opts} searchable className="mt-1" /></label>
      <label className="text-sm text-ink">To Account*<Select required value={f.toCode} onChange={set("toCode")} options={[{ value: "", label: "Select an account" }, ...opts.filter((o) => o.value !== f.fromCode)]} searchable className="mt-1" /></label>
      <div className="grid grid-cols-2 gap-4">
        <label className="text-sm text-ink">Date*<Input type="date" required value={f.date} onChange={set("date")} className="mt-1" /></label>
        <label className="text-sm text-ink">Amount (₹)*<Input type="number" step="0.01" min="0.01" required value={f.amount} onChange={set("amount")} className="mt-1" /></label>
      </div>
      <label className="text-sm text-ink">Reference# <span className="text-ink-soft">(UTR, so the bank line matches it)</span><Input value={f.reference} maxLength={100} onChange={set("reference")} className="mt-1" /></label>
      <label className="text-sm text-ink">Description<Input value={f.notes} maxLength={300} onChange={set("notes")} className="mt-1" placeholder="e.g. Shiprocket wallet recharge" /></label>
      <div className="flex gap-2"><Button type="submit" variant="primary" loading={pending}>Save</Button><Button type="button" variant="secondary" onClick={() => router.back()}>Cancel</Button></div>
    </form>
  );
}
