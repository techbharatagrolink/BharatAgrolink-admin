"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CirclePlus, GripVertical, Info, Settings, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { createManualJournalAction, editJournalAction, reverseJournalAction } from "@/lib/actions/admin/finance-books";
import { cn } from "@/lib/utils";
import { BOOKS } from "./books-parts";

/*
 * New / Edit Journal laid out like Zoho Books: Date, Reverse Journal Date, Journal#, Reference#, Notes, Reporting
 * Method, Currency, then ACCOUNT / DESCRIPTION / CONTACT (INR) / DEBITS / CREDITS rows, Add New Row, Sub Total /
 * Total / Difference and a Save / Cancel bar at the foot. Dates are typed dd/MM/yyyy (Zoho's format, whatever the
 * browser's language). Editing reverses the entry and posts the corrected one (the rules then leave it alone).
 * accounts: [{ id, code, name }]; contacts: [{ type, id, name }].
 */

const paise = (v) => Math.round((Number(v) || 0) * 100);
const amt = (p) => (p / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const blank = () => ({ key: Math.random().toString(36).slice(2), accountId: "", debit: "", credit: "", description: "", contact: "", refType: null, refId: null });
const toDmy = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso ?? "") ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");
/** dd/MM/yyyy (also d/M/yyyy, dd-MM-yyyy) -> yyyy-MM-dd, or "" when it is not a real date. */
function toIso(dmy) {
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(String(dmy ?? "").trim());
  if (!m) return "";
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return "";
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
const TYPE_LABEL = { seller: "Sellers", vendor: "Providers", customer: "Customers" };

const label = "pt-2 text-[14px] text-ink";
const req = "pt-2 text-[14px] text-[#d6475d]";
const box = "h-9 w-full rounded-md border border-[#d7d9e3] bg-white px-3 text-[14px] text-ink outline-none focus:border-[#408dfb] focus:ring-1 focus:ring-[#408dfb]";
const cell = "w-full resize-y border-0 bg-transparent px-3 py-2 text-[14px] text-ink outline-none placeholder:text-[#9a9fb4] focus:bg-[#f7faff]";
const th = "px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6c718a]";

export function JournalEditForm({ journal, accounts, contacts = [], today = "", copyFrom = null }) {
  const isNew = !journal;
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  const from = journal ?? copyFrom; // copyFrom: "Clone as new journal" prefills a new journal with another entry's lines
  const [date, setDate] = useState(toDmy(isNew ? (copyFrom ? String(copyFrom.entryDate ?? "").slice(0, 10) : today) : String(journal.entryDate ?? "").slice(0, 10)));
  const [reverseDate, setReverseDate] = useState("");
  const [reference, setReference] = useState(from?.reference ?? "");
  const [notes, setNotes] = useState(journal ? journal.narration ?? "" : copyFrom ? `Copy of ${copyFrom.journalNo}: ${copyFrom.narration ?? ""}`.slice(0, 500) : "");
  const [reason, setReason] = useState("");
  const [lines, setLines] = useState(() => (!from ? [blank(), blank()] : from.lines.map((l) => ({
    key: `l${l.lineNo}`, accountId: String(l.accountId), debit: l.debit ? String(l.debit) : "", credit: l.credit ? String(l.credit) : "",
    description: l.description ?? "", contact: l.partyType && l.partyId ? `${l.partyType}|${l.partyId}` : "", refType: l.refType ?? null, refId: l.refId ?? null,
  }))));

  // the journal's own contacts are always offered, even when missing from the list
  const contactGroups = useMemo(() => {
    const groups = { seller: [], vendor: [], customer: [] };
    const seen = new Set();
    for (const c of contacts) { if (groups[c.type]) { groups[c.type].push(c); seen.add(`${c.type}|${c.id}`); } }
    for (const l of from?.lines ?? []) {
      const k = `${l.partyType}|${l.partyId}`;
      if (l.partyType && l.partyId && groups[l.partyType] && !seen.has(k)) { groups[l.partyType].unshift({ type: l.partyType, id: String(l.partyId), name: l.partyName ?? String(l.partyId) }); seen.add(k); }
    }
    return groups;
  }, [contacts, from]);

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
    const entryDate = toIso(date);
    if (!entryDate) return setMessage("Enter the date as dd/MM/yyyy.");
    const revIso = reverseDate.trim() ? toIso(reverseDate) : "";
    if (reverseDate.trim() && !revIso) return setMessage("Enter the reverse journal date as dd/MM/yyyy.");
    if (revIso && revIso <= entryDate) return setMessage("The reverse journal date must be after the journal date.");
    if (notes.trim().length < 3) return setMessage("Notes are required.");
    const used = lines.filter((l) => l.accountId || paise(l.debit) || paise(l.credit));
    if (used.length < 2) return setMessage("A journal needs at least two rows.");
    if (used.some((l) => !l.accountId)) return setMessage("Select an account on every row.");
    if (used.some((l) => (paise(l.debit) > 0) === (paise(l.credit) > 0))) return setMessage("Each row needs either a debit or a credit.");
    if (diff !== 0) return setMessage(`Debits and credits differ by ₹${amt(Math.abs(diff))}.`);
    if (!isNew && reason.trim().length < 3) return setMessage("Give the reason for the change.");
    const body = used.map((l) => {
      const [partyType, partyId] = l.contact ? l.contact.split("|") : [null, null];
      return { accountId: l.accountId, debit: l.debit, credit: l.credit, description: l.description, partyType, partyId, refType: l.refType, refId: l.refId };
    });
    const result = isNew
      ? await createManualJournalAction({ entryDate, reference, narration: notes, lines: body })
      : await editJournalAction(journal.id, { entryDate, reference, narration: notes, reason, lines: body });
    if (!result.ok) return setMessage(result.message);
    const saved = result.data;
    let note = isNew ? `Saved ${saved?.journalNo ?? "the journal"}.` : `Saved as ${saved?.journalNo ?? "a new entry"}; ${journal.journalNo} is reversed.`;
    if (revIso && saved?.id) {
      const rev = await reverseJournalAction(saved.id, revIso, `Reverse journal date ${toDmy(revIso)}`);
      note += rev.ok ? ` Reversal ${rev.data?.journalNo ?? ""} dated ${toDmy(revIso)}.` : ` Reversal not posted: ${rev.message}`;
    }
    notify(note);
    router.push(saved?.id ? `${BOOKS}/journals/${saved.id}${isNew ? "?from=manual" : ""}` : `${BOOKS}/manual-journals`);
  });

  const cancelHref = isNew ? `${BOOKS}/manual-journals` : `${BOOKS}/journals/${journal.id}`;

  return (
    <div className="-mx-3 -mt-5 flex min-h-[calc(100vh-4rem)] flex-col bg-white sm:-mx-5 lg:-mx-6">
      <div className="flex items-center justify-between border-b border-[#ebeaf2] px-6 py-4">
        <h1 className="text-[22px] font-normal text-ink">{isNew ? (copyFrom ? `New Journal (clone of ${copyFrom.journalNo})` : "New Journal") : "Edit Journal"}</h1>
        <Link href={cancelHref} aria-label="Close" className="text-[#6c718a] hover:text-ink"><X className="size-5" /></Link>
      </div>

      <div className="max-w-[1100px] flex-1 px-6 py-6">
        <div className="grid max-w-[620px] grid-cols-[180px_1fr] gap-x-4 gap-y-4">
          <span className={req}>Date*</span>
          <input className={box} value={date} onChange={(e) => setDate(e.target.value)} placeholder="dd/MM/yyyy" inputMode="numeric" />

          <span className={label}>Reverse Journal Date</span>
          <div>
            <input className={box} value={reverseDate} onChange={(e) => setReverseDate(e.target.value)} placeholder="dd/MM/yyyy" inputMode="numeric" />
            <p className="mt-1 flex items-center gap-1 text-xs text-ink-soft"><Info className="size-3.5" />A reversing journal dated this day is posted when you save.</p>
          </div>

          <span className={req}>Journal#*</span>
          <div className="relative">
            <input className={cn(box, "bg-[#f7f7fa] pr-9 text-ink-soft")} value={isNew ? "Auto-generated" : journal.journalNo} readOnly />
            <Settings className="absolute right-3 top-2.5 size-4 text-[#408dfb]" aria-hidden />
          </div>

          <span className={label}>Reference#</span>
          <input className={box} value={reference} onChange={(e) => setReference(e.target.value)} maxLength={100} />

          <span className={req}>Notes*</span>
          <textarea className={cn(box, "h-20 resize-y py-2")} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />

          <span className={label}>Reporting Method</span>
          <div className="flex flex-wrap items-center gap-5 pt-2 text-[14px]">
            <label className="inline-flex items-center gap-2"><input type="radio" checked readOnly className="accent-[#408dfb]" />Accrual and Cash</label>
            <label className="inline-flex items-center gap-2 text-ink-muted" title="The books report one way only"><input type="radio" disabled />Accrual Only</label>
            <label className="inline-flex items-center gap-2 text-ink-muted" title="The books report one way only"><input type="radio" disabled />Cash Only</label>
          </div>

          <span className={label}>Currency</span>
          <select className={box} value="INR" disabled><option value="INR">INR- Indian Rupee</option></select>

          {!isNew && (
            <>
              <span className={req}>Reason for change*</span>
              <input className={box} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="e.g. wrong date, amount corrected" />
            </>
          )}
        </div>

        <div className="mt-10 overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse">
            <thead className="border-y border-[#ebeaf2]">
              <tr>
                <th className="w-6" />
                <th className={cn(th, "w-[26%] border-r border-[#ebeaf2]")}>Account</th>
                <th className={cn(th, "border-r border-[#ebeaf2]")}>Description</th>
                <th className={cn(th, "w-[20%] border-r border-[#ebeaf2]")}>Contact (INR)</th>
                <th className={cn(th, "w-32 border-r border-[#ebeaf2] text-right")}>Debits</th>
                <th className={cn(th, "w-32 text-right")}>Credits</th>
                <th className="w-8" />
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.key} className="group border-b border-[#ebeaf2] align-top">
                  <td className="pt-3 text-[#c5c7d4]"><GripVertical className="size-4" aria-hidden /></td>
                  <td className="border-r border-[#ebeaf2]">
                    <select className={cn(cell, "h-12 cursor-pointer", !l.accountId && "text-[#9a9fb4]")} value={l.accountId} onChange={setLine(l.key, "accountId")}>
                      <option value="">Select an account</option>
                      {accounts.map((a) => <option key={a.id} value={String(a.id)}>{a.name} ({a.code})</option>)}
                    </select>
                  </td>
                  <td className="border-r border-[#ebeaf2]"><textarea className={cn(cell, "h-12")} placeholder="Description" value={l.description} onChange={setLine(l.key, "description")} maxLength={300} /></td>
                  <td className="border-r border-[#ebeaf2]">
                    <select className={cn(cell, "h-12 cursor-pointer", !l.contact && "text-[#9a9fb4]")} value={l.contact} onChange={setLine(l.key, "contact")}>
                      <option value="">Select Contact</option>
                      {Object.entries(contactGroups).filter(([, list]) => list.length).map(([type, list]) => (
                        <optgroup key={type} label={TYPE_LABEL[type]}>
                          {list.map((c) => <option key={`${c.type}|${c.id}`} value={`${c.type}|${c.id}`}>{c.name}</option>)}
                        </optgroup>
                      ))}
                    </select>
                  </td>
                  <td className="border-r border-[#ebeaf2]"><input type="number" min="0" step="0.01" inputMode="decimal" className={cn(cell, "h-12 text-right tabular-nums")} value={l.debit} onChange={setLine(l.key, "debit")} /></td>
                  <td><input type="number" min="0" step="0.01" inputMode="decimal" className={cn(cell, "h-12 text-right tabular-nums")} value={l.credit} onChange={setLine(l.key, "credit")} /></td>
                  <td className="pt-3 text-center">
                    <button type="button" aria-label="Remove row" disabled={lines.length <= 2}
                      className="text-[#d6475d] opacity-0 group-hover:opacity-100 disabled:hidden" onClick={() => setLines((all) => all.filter((x) => x.key !== l.key))}>
                      <X className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap items-start justify-between gap-6">
          <button type="button" onClick={() => setLines((all) => [...all, blank()])}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#f2f3f7] px-3 py-2 text-[14px] text-ink hover:bg-[#e8eaf1]">
            <CirclePlus className="size-4 text-[#408dfb]" />Add New Row
          </button>
          <div className="w-full max-w-[630px] rounded-lg bg-[#f7f7fa] px-5 py-4 text-[14px]">
            <div className="grid grid-cols-[1fr_130px_130px] py-2"><span>Sub Total</span><span className="text-right tabular-nums">{amt(dr)}</span><span className="text-right tabular-nums">{amt(cr)}</span></div>
            <div className="grid grid-cols-[1fr_130px_130px] py-3 text-[17px] font-semibold"><span>Total (₹)</span><span className="text-right tabular-nums">{amt(dr)}</span><span className="text-right tabular-nums">{amt(cr)}</span></div>
            <div className="grid grid-cols-[1fr_260px] py-2 text-[#d6475d]"><span>Difference</span><span className="text-right tabular-nums">{amt(Math.abs(diff))}</span></div>
          </div>
        </div>

        {!isNew && (
          <p className="mt-6 max-w-3xl text-xs text-ink-muted">
            Saving reverses {journal.journalNo} and posts this journal in its place; both stay in the books, linked, and the change shows in Activity Logs.
            The automatic rules leave this item alone from now on; reverse the new journal to hand it back to them.
          </p>
        )}
      </div>

      <div className="sticky bottom-0 z-30 flex items-center gap-3 border-t border-[#ebeaf2] bg-white px-6 py-3 shadow-[0_-2px_8px_rgba(0,0,0,0.04)]">
        <Button variant="primary" onClick={save} loading={pending}>Save</Button>
        <Link href={cancelHref} className="inline-flex h-9 items-center rounded-md border border-[#d7d9e3] px-4 text-[14px] text-ink hover:bg-[#f2f3f7]">Cancel</Link>
        {message && <span className="text-sm text-[#d6475d]">{message}</span>}
      </div>
    </div>
  );
}
