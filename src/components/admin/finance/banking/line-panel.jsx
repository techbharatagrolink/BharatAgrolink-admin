"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Paperclip, Search, Trash2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { GST_TREATMENT_OPTIONS, NewVendorDialog } from "@/components/admin/finance/purchases/vendor-dialog";
import { attachFilesAction, categorizeBankLineAction, matchBankLineAction, removeAttachmentAction, uncategorizeBankLineAction } from "@/lib/actions/admin/finance-banking";

/*
 * Zoho Books' statement line panel: MATCH TRANSACTIONS (best + possible matches, search, Match) and CATEGORIZE MANUALLY
 * (category, then the fields that category needs: an Expense makes the expense, a Vendor Payment the payment, a
 * Transfer the transfer entry; the rest post the bank entry against the account picked). The line's date and amount
 * come from the statement and are not edited here.
 */

const OUR_STATE = "MP";
const RATES = [0, 0.1, 0.25, 1, 1.5, 3, 5, 18, 40, 12, 28];
const MODES = ["Bank Transfer", "UPI", "NEFT", "RTGS", "IMPS", "Cheque"];
const SOURCE = {
  order_delivery: "Order delivery", order_payment: "Order payment", order_courier: "Courier", seller_payout: "Seller payout",
  razorpay_settlement: "Razorpay settlement", expense: "Expense", bill: "Bill", vendor_payment: "Vendor payment",
  sales_receipt: "Customer payment", transfer: "Transfer", manual: "Manual journal", zoho_wallet: "Imported journal",
};
const money2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rs = (v) => `₹${money2.format(Number(v) || 0)}`;
const dmy = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : "");

const tabCls = (on) => cn("border-b-2 pb-2 text-[13px] font-medium uppercase tracking-[0.02em]", on ? "border-[#408dfb] text-[#408dfb]" : "border-transparent text-[#6c718a] hover:text-ink");

function Row({ label, required, children }) {
  return (
    <div className="grid items-start gap-2 py-2 sm:grid-cols-[170px_1fr]">
      <span className={cn("pt-2 text-[13px]", required ? "text-[#d6475d]" : "text-ink")}>{label}{required ? "*" : ""}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

const MAX_FILES = 5;
const MAX_BYTES = 10 * 1024 * 1024;
const kb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Zoho "Attach Receipt": pick or drag & drop up to 5 PDF / JPG / PNG files of 10 MB each. */
const OK_TYPES = ["application/pdf", "image/jpeg", "image/png"];
export function ReceiptPicker({ files, setFiles, already = 0 }) {
  const { notify } = useToast();
  const [over, setOver] = useState(false);
  const room = MAX_FILES - already;
  const full = room <= files.length;
  const take = (picked) => {
    const bad = picked.find((f) => !OK_TYPES.includes(f.type));
    if (bad) { notify({ tone: "error", message: `${bad.name}: only PDF, JPG or PNG files.` }); return; }
    const big = picked.find((f) => f.size > MAX_BYTES);
    if (big) { notify({ tone: "error", message: `${big.name} is over 10 MB.` }); return; }
    const next = [...files, ...picked].slice(0, room);
    if (files.length + picked.length > room) notify({ tone: "error", message: `At most ${MAX_FILES} files on one record.` });
    setFiles(next);
  };
  const add = (e) => {
    const picked = [...(e.target.files ?? [])];
    e.target.value = "";
    take(picked);
  };
  const drop = (e) => {
    e.preventDefault();
    setOver(false);
    if (!full) take([...(e.dataTransfer?.files ?? [])]);
  };
  return (
    <div>
      <div className="text-[13px] text-ink">Attach Receipt</div>
      <label
        onDragOver={(e) => { e.preventDefault(); if (!full) setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
        className={cn("mt-1.5 flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed px-3 py-4 text-center text-sm text-ink hover:bg-[#f7f9fc]",
          over ? "border-[#408dfb] bg-[#eef5ff]" : "border-[#c9ccd8]", full && "pointer-events-none opacity-50")}
      >
        <Upload className="size-5 text-ink-soft" />
        <span><span className="font-medium text-[#408dfb]">Upload File</span> or drag &amp; drop here</span>
        <input type="file" multiple accept="application/pdf,image/jpeg,image/png" onChange={add} className="hidden" />
      </label>
      <p className="mt-1 text-xs text-ink-soft">You can upload a maximum of {MAX_FILES} files, 10MB each</p>
      {files.length > 0 && (
        <ul className="mt-2 space-y-1">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex items-center gap-2 text-[13px]">
              <Paperclip className="size-3.5 text-ink-soft" /><span className="truncate">{f.name}</span><span className="text-ink-soft">{kb(f.size)}</span>
              <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="text-[#d6475d]" aria-label="Remove"><X className="size-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

async function sendFiles(entity, id, files) {
  if (!files.length) return { ok: true };
  const fd = new FormData();
  for (const f of files) fd.append("files", f);
  return attachFilesAction(entity, id, fd);
}

/** Files already on the line (and on the expense made for it), with upload of more. */
function Attachments({ line, attachments, canEdit }) {
  const router = useRouter();
  const { notify } = useToast();
  const [files, setFiles] = useState([]);
  const [pending, start] = useTransition();
  const [expenseId] = String(line.manual?.doc ?? "").startsWith("expense:") ? [Number(line.manual.doc.split(":")[1])] : [null];
  return (
    <div className="mt-4 border-t border-line pt-3">
      <div className="mb-1 text-[13px] font-medium text-ink">Attachments ({attachments.length})</div>
      {attachments.length === 0 && <p className="text-xs text-ink-soft">No receipt attached.</p>}
      <ul className="space-y-1">
        {attachments.map((a) => (
          <li key={a.id} className="flex items-center gap-2 text-[13px]">
            <Paperclip className="size-3.5 text-ink-soft" />
            <a href={a.url} target="_blank" rel="noopener noreferrer" className="truncate text-[#408dfb] hover:underline">{a.name}</a>
            <span className="text-ink-soft">{kb(a.size)}</span>
            {canEdit && <button type="button" className="text-[#d6475d]" aria-label="Remove file" onClick={() => start(async () => {
              const r = await removeAttachmentAction(a.id);
              if (!r.ok) notify({ tone: "error", message: r.message }); else router.refresh();
            })}><Trash2 className="size-3.5" /></button>}
          </li>
        ))}
      </ul>
      {canEdit && attachments.length < MAX_FILES && (
        <div className="mt-3">
          <ReceiptPicker files={files} setFiles={setFiles} already={attachments.length} />
          {files.length > 0 && <Button type="button" size="sm" className="mt-2" loading={pending} onClick={() => start(async () => {
            const r = await sendFiles(expenseId ? "expense" : "bank_line", expenseId ?? line.id, files);
            if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
            setFiles([]);
            router.refresh();
          })}>Attach</Button>}
        </div>
      )}
    </div>
  );
}

/** A statement line someone categorised or matched by hand: what was done, and Uncategorize. */
export function HandDonePanel({ line, closeHref, canEdit, attachments = [] }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const m = line.manual;
  return (
    <div className="space-y-3 text-sm">
      <div className="rounded-md bg-[#eef7f1] px-4 py-3 text-ink">
        <div className="font-medium">{m.label}{m.accountName ? ` → ${m.accountName} (${m.accountCode})` : ""}</div>
        {m.party && <div className="text-ink-soft">{m.party}</div>}
        {m.customer && m.customer !== m.party && <div className="text-ink-soft">Customer: {m.customer}</div>}
        {m.note && <div className="text-ink-soft">{m.note}</div>}
        <div className="mt-1 text-xs text-ink-soft">By {m.by ?? "admin"}{m.at ? ` · ${String(m.at).replace("T", " ").slice(0, 16)}` : ""}</div>
      </div>
      {canEdit && <Button type="button" variant="secondary" loading={pending} onClick={() => start(async () => {
        const r = await uncategorizeBankLineAction(line.id);
        if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
        notify({ tone: "success", message: m.doc ? "Uncategorized; the document made for it was voided." : "Uncategorized." });
        router.push(closeHref, { scroll: false });
      })}>Uncategorize</Button>}
      <Attachments line={line} attachments={attachments} canEdit={canEdit} />
      <p className="text-xs text-ink-soft">{m.doc ? "Uncategorize voids the expense, payment or transfer made for this line and sends the line back to the matcher." : "Uncategorize sends the line back to the matcher."}</p>
    </div>
  );
}

function Candidate({ c, picked, onPick }) {
  return (
    <label className={cn("flex cursor-pointer gap-3 border-b border-[#f0f0f4] px-3 py-3 hover:bg-[#f7f9fc]", picked && "bg-[#eef5ff]")}>
      <input type="radio" name="match" checked={picked} onChange={onPick} className="mt-1" />
      <div className="min-w-0 flex-1 text-[13px]">
        <div className="flex justify-between gap-2"><span className="font-medium text-ink">{SOURCE[c.source] ?? c.source} · {c.no ?? `#${c.journalId}`}</span><span className="tabular-nums text-ink">{rs(c.amount)}</span></div>
        <div className="text-ink-soft">{dmy(c.date)}{c.reference ? ` · Ref# ${c.reference}` : ""}</div>
        {c.narration && <div className="truncate text-ink-soft" title={c.narration}>{c.narration}</div>}
      </div>
    </label>
  );
}

function MatchTab({ line, candidates, mq, searchHref, closeHref }) {
  const router = useRouter();
  const { notify } = useToast();
  const [picked, setPicked] = useState(null);
  const [q, setQ] = useState(mq ?? "");
  const [pending, start] = useTransition();
  const all = [...(candidates?.best ?? []), ...(candidates?.possible ?? [])];
  const chosen = all.find((c) => c.journalId === picked);
  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto">
        <div className="mb-2 text-[13px] font-semibold text-ink">Best Matches</div>
        <div className="rounded-md border border-[#ebeaf2]">
          {(candidates?.best ?? []).length === 0 ? <p className="px-3 py-4 text-[13px] text-ink-muted">No entry of {rs(line.amount)} within 15 days.</p>
            : candidates.best.map((c) => <Candidate key={c.journalId} c={c} picked={picked === c.journalId} onPick={() => setPicked(c.journalId)} />)}
        </div>
        <div className="mt-5 mb-2 flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-ink">Possible Matches</span>
          <form className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); router.push(searchHref(q), { scroll: false }); }}>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Amount, reference or text" className="h-8 w-56 text-[13px]" />
            <button type="submit" className="inline-flex size-8 items-center justify-center rounded-md bg-[#408dfb] text-white" aria-label="Search"><Search className="size-3.5" /></button>
          </form>
        </div>
        <div className="rounded-md border border-[#ebeaf2]">
          {(candidates?.possible ?? []).length === 0 ? <p className="px-3 py-4 text-[13px] text-ink-muted">{mq ? "Nothing found." : "No other entry on this account within 60 days."}</p>
            : candidates.possible.map((c) => <Candidate key={c.journalId} c={c} picked={picked === c.journalId} onPick={() => setPicked(c.journalId)} />)}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
        <span className={cn("text-[13px]", chosen && Math.abs(chosen.amount - line.amount) > 0.004 ? "text-[#d6475d]" : "text-ink-soft")}>
          {chosen ? (Math.abs(chosen.amount - line.amount) > 0.004 ? `Selected ${rs(chosen.amount)}: the amount differs from ${rs(line.amount)}` : `Selected ${rs(chosen.amount)}`) : "Pick one entry to match"}
        </span>
        <div className="flex gap-2">
          <Button type="button" variant="primary" disabled={!chosen} loading={pending} onClick={() => start(async () => {
            const r = await matchBankLineAction(line.id, picked);
            if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
            notify({ tone: "success", message: "Matched." });
            router.push(closeHref, { scroll: false });
          })}>Match</Button>
          <Link href={closeHref} scroll={false} className="inline-flex h-9 items-center rounded-md border border-[#e4e4ec] px-3 text-sm text-ink hover:bg-[#f2f3f7]">Cancel</Link>
        </div>
      </div>
    </div>
  );
}

function CategorizeTab({ line, kinds, accounts, purchaseMeta, vendors, customers, closeHref }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const side = line.debit > 0 ? "out" : "in";
  const kindList = useMemo(() => Object.entries(kinds).filter(([, k]) => k.side === side), [kinds, side]);
  // Providers added here with "+ New Vendor" join the list at once.
  const [added, setAdded] = useState([]);
  const [newVendor, setNewVendor] = useState(false);
  const allVendors = useMemo(() => [...vendors, ...added], [vendors, added]);
  const vendorById = useMemo(() => new Map(allVendors.map((x) => [String(x.id), x])), [allVendors]);
  const [v, setV] = useState({
    kind: side === "out" ? "expense" : "customer_payment", accountCode: "", expenseAccountCode: "", vendorId: "", party: "",
    reference: line.ref ?? "", notes: line.description ?? "", expenseType: "services", hsnSac: "", gstTreatment: "", sourceState: "",
    destinationState: OUR_STATE, reverseCharge: false, gstRate: "0", invoiceNo: line.ref ?? "", mode: "Bank Transfer", customerId: "",
  });
  const [files, setFiles] = useState([]);
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e }));
  const k = kinds[v.kind] ?? {};
  const pickKind = (e) => { const kind = e.target.value; setV((s) => ({ ...s, kind, accountCode: kinds[kind]?.account ?? "" })); };
  const pickVendor = (e) => {
    const vd = vendorById.get(e.target.value);
    setV((s) => ({ ...s, vendorId: e.target.value, gstTreatment: vd?.gstTreatment ?? s.gstTreatment, sourceState: vd?.sourceState ?? s.sourceState, party: vd?.displayName ?? s.party }));
  };
  const accountOpts = (list) => list.map((a) => ({ value: a.code, label: `${a.name} (${a.code})` }));
  const moneyAccounts = accounts.filter((a) => a.code !== line.accountCode && (a.code.startsWith("11") || (a.code.startsWith("13") && /wallet/i.test(a.name)) || a.code === "1412"));
  const otherAccounts = accounts.filter((a) => a.code !== line.accountCode);
  const states = (purchaseMeta?.states ?? []).map((s) => ({ value: s.code, label: `[${s.code}] - ${s.name}` }));
  const accountValue = v.accountCode || k.account || "";

  const submit = (e) => {
    e.preventDefault();
    const body = { kind: v.kind, reference: v.reference || null, notes: v.notes || null, party: v.party || null, customerId: k.customer && v.customerId ? Number(v.customerId) : null };
    if (v.kind === "expense") Object.assign(body, {
      expenseAccountCode: v.expenseAccountCode, vendorId: v.vendorId ? Number(v.vendorId) : null, expenseType: v.expenseType, hsnSac: v.hsnSac || null,
      gstTreatment: v.gstTreatment || null, sourceState: v.sourceState || null, destinationState: v.destinationState || null,
      reverseCharge: v.reverseCharge, gstRate: Number(v.gstRate) || 0, invoiceNo: v.invoiceNo || null,
    });
    else if (k.doc === "vpay") Object.assign(body, { vendorId: v.vendorId ? Number(v.vendorId) : null, mode: v.mode });
    else body.accountCode = accountValue || null;
    start(async () => {
      const r = await categorizeBankLineAction(line.id, body);
      if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
      const doc = String(r.data?.doc ?? "");
      const sent = await sendFiles(doc.startsWith("expense:") ? "expense" : "bank_line", doc.startsWith("expense:") ? Number(doc.split(":")[1]) : line.id, files);
      if (!sent.ok) notify({ tone: "error", message: `${k.label ?? "Categorized"} recorded, but the files were not attached: ${sent.message}` });
      else notify({ tone: "success", message: `${k.label ?? "Categorized"} recorded${files.length ? ` with ${files.length} file${files.length === 1 ? "" : "s"}` : ""}.` });
      router.push(closeHref, { scroll: false });
    });
  };

  return (
    <form onSubmit={submit} className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto pr-1">
        <Row label="Category" required>
          <Select value={v.kind} onChange={pickKind} options={kindList.map(([value, x]) => ({ value, label: x.label }))} searchable />
        </Row>

        {v.kind === "expense" && (
          <Row label="Expense Account" required>
            <Select value={v.expenseAccountCode} onChange={set("expenseAccountCode")} options={accountOpts(purchaseMeta?.accounts?.expense ?? [])} placeholder="Select an account" required />
          </Row>
        )}
        {k.doc === "transfer" && (() => {
          // Zoho: From Account and To Account; this bank account is filled in on its side and the other is picked.
          const here = accounts.find((a) => a.code === line.accountCode);
          const fixed = <Input value={here ? here.name : line.accountName ?? line.accountCode} readOnly className="bg-[#f7f7fa]" />;
          const pick = <Select value={v.accountCode} onChange={set("accountCode")} options={accountOpts([...moneyAccounts, ...otherAccounts.filter((a) => !moneyAccounts.includes(a))])} placeholder="Select an account" required searchable />;
          return (
            <>
              <Row label="From Account" required>{side === "out" ? fixed : pick}</Row>
              <Row label="To Account" required>{side === "out" ? pick : fixed}</Row>
            </>
          );
        })()}
        {!k.doc && (
          <Row label={side === "out" ? "Paid To Account" : "Received From Account"} required>
            <Select value={accountValue} onChange={set("accountCode")} options={accountOpts(otherAccounts)} placeholder="Select an account" required />
          </Row>
        )}

        <Row label="Date" required><Input value={dmy(line.date)} readOnly className="bg-[#f7f7fa]" /></Row>
        <Row label="Amount" required><div className="pt-1 text-xl text-[#d6475d] tabular-nums">{rs(line.debit || line.credit)}</div></Row>

        {v.kind === "expense" && (
          <>
            <Row label="Expense Type" required>
              <div className="flex gap-5 pt-2 text-sm">
                {["goods", "services"].map((t) => (
                  <label key={t} className="flex items-center gap-1.5"><input type="radio" checked={v.expenseType === t} onChange={() => setV((x) => ({ ...x, expenseType: t }))} />{t === "goods" ? "Goods" : "Services"}</label>
                ))}
              </div>
            </Row>
            <Row label={v.expenseType === "goods" ? "HSN Code" : "SAC"}><Input value={v.hsnSac} onChange={set("hsnSac")} maxLength={8} /></Row>
          </>
        )}

        {(v.kind === "expense" || k.doc === "vpay") && (
          <Row label="Vendor" required={k.doc === "vpay"}>
            <Select value={v.vendorId} onChange={pickVendor} options={allVendors.map((x) => ({ value: String(x.id), label: x.displayName, hint: x.companyName && x.companyName !== x.displayName ? x.companyName : "" }))}
              placeholder="Select a vendor" required={k.doc === "vpay"} searchable footer={{ label: "New Vendor", onClick: () => setNewVendor(true) }} />
            {newVendor && (
              <NewVendorDialog open onClose={() => setNewVendor(false)} states={states}
                onCreated={(vd) => {
                  setAdded((list) => [...list, vd]);
                  setV((s) => ({ ...s, vendorId: String(vd.id), gstTreatment: vd.gstTreatment ?? s.gstTreatment, sourceState: vd.sourceState ?? s.sourceState, party: vd.displayName }));
                }} />
            )}
          </Row>
        )}

        {v.kind === "expense" && (
          <>
            <Row label="GST Treatment" required>
              <Select value={v.gstTreatment} onChange={set("gstTreatment")} options={GST_TREATMENT_OPTIONS} placeholder="Select" />
            </Row>
            {v.gstTreatment !== "overseas" && <Row label="Source of Supply" required><Select value={v.sourceState} onChange={set("sourceState")} options={states} placeholder="Select" /></Row>}
            <Row label="Destination of Supply" required><Select value={v.destinationState} onChange={set("destinationState")} options={states} /></Row>
            <Row label="Reverse Charge"><Checkbox checked={v.reverseCharge} onChange={set("reverseCharge")} label="This transaction is applicable for reverse charge" /></Row>
            <Row label="Tax"><Select value={v.gstRate} onChange={set("gstRate")} options={RATES.map((r) => ({ value: String(r), label: r ? `GST ${r}%` : "Select a Tax" }))} /></Row>
            <Row label="Invoice#" required><Input value={v.invoiceNo} onChange={set("invoiceNo")} maxLength={50} required /></Row>
          </>
        )}

        {k.doc === "vpay" && (
          <Row label="Payment Mode"><Select value={v.mode} onChange={set("mode")} options={MODES.map((m) => ({ value: m, label: m }))} /></Row>
        )}
        {v.kind !== "expense" && !k.doc && (
          <Row label={side === "out" ? "Paid To" : "Received From"}><Input value={v.party} onChange={set("party")} maxLength={150} placeholder="Name (optional)" /></Row>
        )}
        {v.kind !== "expense" && <Row label="Reference#"><Input value={v.reference} onChange={set("reference")} maxLength={80} /></Row>}
        <Row label="Description"><Textarea value={v.notes} onChange={set("notes")} rows={3} maxLength={500} /></Row>
        {k.customer && (
          <Row label="Customer">
            <Select value={v.customerId} onChange={set("customerId")} options={customers.map((c) => ({ value: String(c.id), label: c.name }))} placeholder="Select a customer" searchable />
          </Row>
        )}
        <div className="mt-3 border-t border-line pt-3"><ReceiptPicker files={files} setFiles={setFiles} /></div>

        {k.doc === "vpay" && <p className="mt-1 text-xs text-ink-soft">{k.advance ? "Saved as an advance to this vendor (Dr Accounts Payable): set it against the vendor\u2019s bills later from the payment page." : "The payment is saved unused; set it against the vendor\u2019s bills from the payment page."}</p>}
        {!k.doc && <p className="mt-1 text-xs text-ink-soft">Posts {side === "out" ? "Dr" : "Cr"} the account picked, {side === "out" ? "Cr" : "Dr"} this bank account, on the statement date.</p>}
      </div>
      <div className="mt-3 flex gap-2 border-t border-line pt-3">
        <Button type="submit" variant="primary" loading={pending}>Save</Button>
        <Link href={closeHref} scroll={false} className="inline-flex h-9 items-center rounded-md border border-[#e4e4ec] px-3 text-sm text-ink hover:bg-[#f2f3f7]">Cancel</Link>
      </div>
    </form>
  );
}

/** The right-hand panel of a statement line that still needs explaining. */
export function LineActionPanel({ line, tab, kinds, accounts, purchaseMeta, vendors, customers = [], candidates, mq, hrefs, closeHref }) {
  const searchHref = (q) => (q.trim() ? hrefs.search.replace("__Q__", encodeURIComponent(q.trim())) : hrefs.match);
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-end justify-between border-b border-[#ebeaf2] px-5 pt-4">
        <div className="flex gap-6">
          <Link href={hrefs.match} scroll={false} className={tabCls(tab === "match")}>Match Transactions</Link>
          <Link href={hrefs.categorize} scroll={false} className={tabCls(tab === "categorize")}>Categorize Manually</Link>
        </div>
        <Link href={closeHref} scroll={false} aria-label="Close" className="pb-2 text-[#6c718a] hover:text-ink"><X className="size-5" /></Link>
      </div>
      <div className="min-h-0 flex-1 px-5 py-4">
        {tab === "match"
          ? <MatchTab line={line} candidates={candidates} mq={mq} searchHref={searchHref} closeHref={closeHref} />
          : <CategorizeTab line={line} kinds={kinds} accounts={accounts} purchaseMeta={purchaseMeta} vendors={vendors} customers={customers} closeHref={closeHref} />}
      </div>
    </div>
  );
}
