"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { createManualJournalAction, editJournalAction } from "@/lib/actions/admin/finance-books";
import { cn } from "@/lib/utils";
import { BOOKS, BooksTable, td, tdR, th, thR } from "./books-parts";

const paise = (v) => Math.round((Number(v) || 0) * 100);
const rupees = (p) => (p / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const blank = () => ({ key: Math.random().toString(36).slice(2), accountId: "", debit: "", credit: "", description: "" });

/**
 * Edit an entry by hand (Super Admin). Saving reverses the entry and posts this one in its place; the
 * automatic rules then leave the item alone. accounts: postable accounts [{ id, code, name }].
 * Without `journal` it makes a new manual journal (Accountant > Manual Journals).
 */
export function JournalEditForm({ journal, accounts, today = "" }) {
  const isNew = !journal;
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  const [entryDate, setEntryDate] = useState(isNew ? today : String(journal.entryDate ?? "").slice(0, 10));
  const [reference, setReference] = useState(journal?.reference ?? "");
  const [narration, setNarration] = useState(journal?.narration ?? "");
  const [reason, setReason] = useState("");
  const [lines, setLines] = useState(() => (isNew ? [blank(), blank()] : journal.lines.map((l) => ({
    key: `l${l.lineNo}`, accountId: String(l.accountId), debit: l.debit ? String(l.debit) : "", credit: l.credit ? String(l.credit) : "",
    description: l.description ?? "",
  }))));

  const options = useMemo(() => accounts.map((a) => ({ value: String(a.id), label: `${a.code} ${a.name}` })), [accounts]);
  const dr = lines.reduce((s, l) => s + paise(l.debit), 0);
  const cr = lines.reduce((s, l) => s + paise(l.credit), 0);
  const diff = dr - cr;

  const setLine = (key, field) => (e) => {
    const value = e.target.value;
    setLines((all) => all.map((l) => {
      if (l.key !== key) return l;
      const next = { ...l, [field]: value };
      if (field === "debit" && value) next.credit = "";
      if (field === "credit" && value) next.debit = "";
      return next;
    }));
  };

  const save = () => start(async () => {
    setMessage("");
    const used = lines.filter((l) => l.accountId || paise(l.debit) || paise(l.credit));
    if (used.length < 2) return setMessage("An entry needs at least two lines.");
    if (used.some((l) => !l.accountId)) return setMessage("Choose an account on every line.");
    if (used.some((l) => (paise(l.debit) > 0) === (paise(l.credit) > 0))) return setMessage("Each line needs either a debit or a credit.");
    if (diff !== 0) return setMessage(`Debits and credits differ by ₹${rupees(Math.abs(diff))}.`);
    if (isNew) {
      if (!entryDate) return setMessage("Pick the date.");
      if (narration.trim().length < 3) return setMessage("Write what this entry is for.");
      const made = await createManualJournalAction({ entryDate, reference, narration, lines: used });
      if (!made.ok) return setMessage(made.message);
      notify(`Posted ${made.data?.journalNo ?? "the journal"}.`);
      return router.push(made.data?.id ? `${BOOKS}/journals/${made.data.id}` : `${BOOKS}/manual-journals`);
    }
    if (reason.trim().length < 3) return setMessage("Give a reason for the change.");
    const result = await editJournalAction(journal.id, { entryDate, reference, narration, reason, lines: used });
    if (!result.ok) return setMessage(result.message);
    notify(`Saved as ${result.data?.journalNo ?? "a new entry"}; ${journal.journalNo} is reversed.`);
    router.push(`${BOOKS}/journals/${result.data?.id ?? journal.id}`);
  });

  return (
    <div className="space-y-4">
      <Card>
        <div className="grid gap-4 p-4 sm:grid-cols-3">
          <Field label="Date" required>
            <Input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} />
          </Field>
          <Field label="Reference">
            <Input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={100} />
          </Field>
          {!isNew && (
            <Field label="Reason for the change" required>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="e.g. wrong account, amount corrected" />
            </Field>
          )}
          <Field label="Narration" required={isNew} className={isNew ? "sm:col-span-2" : "sm:col-span-3"}>
            <Input value={narration} onChange={(e) => setNarration(e.target.value)} maxLength={500} />
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader title="Lines" />
        <BooksTable>
          <thead>
            <tr>
              <th className={th}>Account</th>
              <th className={th}>Description</th>
              <th className={cn(thR, "w-40")}>Debit (₹)</th>
              <th className={cn(thR, "w-40")}>Credit (₹)</th>
              <th className={cn(th, "w-10")}></th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.key}>
                <td className={cn(td, "min-w-64")}>
                  <Select value={l.accountId} onChange={setLine(l.key, "accountId")} options={options} placeholder="Select an account" />
                </td>
                <td className={td}><Input value={l.description} onChange={setLine(l.key, "description")} maxLength={300} /></td>
                <td className={tdR}><Input type="number" min="0" step="0.01" inputMode="decimal" className="text-right" value={l.debit} onChange={setLine(l.key, "debit")} /></td>
                <td className={tdR}><Input type="number" min="0" step="0.01" inputMode="decimal" className="text-right" value={l.credit} onChange={setLine(l.key, "credit")} /></td>
                <td className={td}>
                  <button type="button" aria-label="Remove line" className="text-ink-muted hover:text-danger-ink disabled:opacity-40"
                    disabled={lines.length <= 2} onClick={() => setLines((all) => all.filter((x) => x.key !== l.key))}>
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td className={td}>
                <button type="button" className="inline-flex items-center gap-1 text-[#408dfb] hover:underline" onClick={() => setLines((all) => [...all, blank()])}>
                  <Plus className="size-4" aria-hidden /> Add line
                </button>
              </td>
              <td className={cn(td, "text-right")}>Total</td>
              <td className={tdR}>{rupees(dr)}</td>
              <td className={tdR}>{rupees(cr)}</td>
              <td className={td}></td>
            </tr>
            {diff !== 0 && (
              <tr>
                <td className={cn(td, "text-right text-danger-ink")} colSpan={4}>Difference ₹{rupees(Math.abs(diff))}</td>
                <td className={td}></td>
              </tr>
            )}
          </tbody>
        </BooksTable>
      </Card>

      {isNew ? (
        <p className="text-xs text-ink-muted">The journal is posted at once. To undo it later, reverse it from its page.</p>
      ) : (
      <p className="text-xs text-ink-muted">
        Saving reverses {journal.journalNo} and posts this entry in its place. Both stay in the books, linked. The automatic rules
        will not change this item any more; reverse the new entry to hand it back to them.
      </p>
      )}
      {message && <p className="text-sm text-danger-ink">{message}</p>}
      <div className="flex gap-2">
        <Button onClick={save} loading={pending}>{isNew ? "Post journal" : "Save changes"}</Button>
        <ButtonLink href={isNew ? `${BOOKS}/manual-journals` : `${BOOKS}/journals/${journal.id}`}>Cancel</ButtonLink>
      </div>
    </div>
  );
}
