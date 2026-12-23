"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FileInput } from "@/components/ui/file-input";
import { Input, Select } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { runBankingAction, saveBankRuleAction, uploadStatementAction } from "@/lib/actions/admin/finance-banking";

/* Accounts > Banking client parts. Matching and posting are automatic on the API; these only start them. */

/** Statement upload for one bank account. */
export function UploadStatement({ accounts, accountCode }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [result, setResult] = useState(null);
  const submit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      const r = await uploadStatementAction(fd);
      if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
      setResult(r.data);
      notify({ tone: "success", message: `${r.data.added} new line(s) imported and matched.` });
      e.target.reset?.();
      router.refresh();
    });
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block text-xs text-ink-muted">Bank account
        <Select name="accountCode" defaultValue={accountCode ?? "1101"} className="mt-1"
          options={accounts.map((a) => ({ value: a.code, label: `${a.name} (${a.code})` }))} />
      </label>
      <FileInput name="file" accept=".xls,.xlsx,.csv,.txt" preview={false}
        hint="HDFC NetBanking statement as downloaded (.xls), or .xlsx / .csv / .txt. Lines already imported are skipped." />
      <Button type="submit" variant="primary" loading={pending}>Import &amp; match</Button>
      {result && (
        <p className="text-xs text-ink-soft">
          {result.total} line(s) in the file, {result.added} new, {result.duplicates} already there ({result.from} to {result.to}).
          Matched {result.matching?.matched ?? 0}, by rule {result.matching?.categorized ?? 0}, in suspense {result.matching?.suspense ?? 0}.
        </p>
      )}
    </form>
  );
}

/** Runs the money rules (payouts, refunds, settlements, wallet charges) and the matcher now. */
export function RunBankingButton() {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  return (
    <Button variant="secondary" loading={pending} onClick={() => start(async () => {
      const r = await runBankingAction();
      if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
      const m = r.data.matching ?? {};
      notify({ tone: "success", message: `Done: ${m.matched ?? 0} matched, ${m.categorized ?? 0} by rule, ${m.suspense ?? 0} in suspense.` });
      router.refresh();
    })}>Run matching now</Button>
  );
}

const DIRS = [{ value: "debit", label: "Money out" }, { value: "credit", label: "Money in" }, { value: "any", label: "Both" }];

/** New rule: words in the narration -> account. */
export function RuleForm({ accounts }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [v, setV] = useState({ name: "", direction: "debit", pattern: "", accountCode: "", gstRate: "0", priority: "100" });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const submit = (e) => {
    e.preventDefault();
    start(async () => {
      const r = await saveBankRuleAction(null, { ...v, gstRate: Number(v.gstRate) || 0, priority: Number(v.priority) || 100 });
      if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
      notify({ tone: "success", message: "Rule saved; the statement was matched again." });
      setV({ name: "", direction: "debit", pattern: "", accountCode: "", gstRate: "0", priority: "100" });
      router.refresh();
    });
  };
  return (
    <form onSubmit={submit} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
      <label className="text-xs text-ink-muted lg:col-span-2">Rule name<Input value={v.name} onChange={set("name")} placeholder="e.g. Office rent" className="mt-1" required /></label>
      <label className="text-xs text-ink-muted">Direction<Select value={v.direction} onChange={set("direction")} options={DIRS} className="mt-1" /></label>
      <label className="text-xs text-ink-muted lg:col-span-3">Words in narration (| between alternatives)<Input value={v.pattern} onChange={set("pattern")} placeholder="RENT|LANDLORD NAME" className="mt-1" required /></label>
      <label className="text-xs text-ink-muted lg:col-span-3">Post to account
        <Select value={v.accountCode} onChange={set("accountCode")} placeholder="Select an account" className="mt-1"
          options={[{ value: "EXCLUDE", label: "Exclude: not company money, do not post" }, ...accounts.map((a) => ({ value: a.code, label: `${a.name} (${a.code})` }))]} />
      </label>
      <label className="text-xs text-ink-muted">GST inside %<Input type="number" min="0" max="28" value={v.gstRate} onChange={set("gstRate")} className="mt-1" /></label>
      <label className="text-xs text-ink-muted">Priority<Input type="number" min="1" max="999" value={v.priority} onChange={set("priority")} className="mt-1" /></label>
      <Button type="submit" variant="primary" loading={pending}>Add rule</Button>
    </form>
  );
}

/** On / off switch of a rule. */
export function RuleToggle({ rule }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  return (
    <Button size="sm" variant="secondary" loading={pending} onClick={() => start(async () => {
      const r = await saveBankRuleAction(rule.id, { isActive: !rule.isActive });
      if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
      router.refresh();
    })}>{rule.isActive ? "Turn off" : "Turn on"}</Button>
  );
}

/** Zoho-style "Add Transaction ▾" menu: import a statement (in a dialog) or run the matcher now. */
export function AddTransactionMenu({ accounts, accountCode, canAdd, canEdit }) {
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [pending, start] = useTransition();
  const run = () => {
    setOpen(false);
    start(async () => {
      const r = await runBankingAction();
      if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
      const m = r.data.matching ?? {};
      notify({ tone: "success", message: `Done: ${m.matched ?? 0} matched, ${m.categorized ?? 0} by rule, ${m.suspense ?? 0} uncategorized.` });
      router.refresh();
    });
  };
  const item = "block w-full px-4 py-2 text-left text-sm text-ink hover:bg-[#408dfb] hover:text-white";
  return (
    <div className="relative">
      <Button variant="secondary" loading={pending} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        Add Transaction <ChevronDown className="ml-1 size-4" />
      </Button>
      {open && (
        <>
          <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-1 w-56 rounded-md border border-line bg-white py-1 shadow-lg">
            {canAdd && <button type="button" className={item} onClick={() => { setOpen(false); setImporting(true); }}>Import Statement</button>}
            {canAdd && <button type="button" className={item} onClick={() => { setOpen(false); router.push(`/admin/accounts/banking/transfer?from=${accountCode}`); }}>Transfer to Another Account</button>}
            <button type="button" className={item} onClick={() => { setOpen(false); router.push(`/admin/accounts/banking/${accountCode}/reconcile`); }}>Reconcile</button>
            {canEdit && <button type="button" className={item} onClick={run}>Run matching now</button>}
          </div>
        </>
      )}
      <Dialog open={importing} onClose={() => setImporting(false)} title="Import Statement" description="Upload the bank statement. Lines already imported are skipped; matching runs at once.">
        <UploadStatement accounts={accounts} accountCode={accountCode} />
      </Dialog>
    </div>
  );
}
