"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { fixHsnSacAction, importItemsAction } from "@/lib/actions/admin/finance-books";

/** CSV columns, shared by export and import (import reads them by header name, any order). */
const COLUMNS = [
  ["Item Name", "name"], ["Item Type", "type"], ["Unit", "unit"], ["HSN/SAC", "hsnSac"], ["Tax Preference", "taxPreference"],
  ["Exemption Reason", "exemptionReason"], ["Intra State Tax %", "gstRate"], ["Inter State Tax %", "interGstRate"],
  ["Sellable", "sellable"], ["Selling Price", "sellingPrice"], ["Sales Account Code", "salesAccountCode"], ["Sales Description", "salesDescription"],
  ["Purchasable", "purchasable"], ["Cost Price", "costPrice"], ["Purchase Account Code", "purchaseAccountCode"],
  ["Purchase Description", "purchaseDescription"], ["Preferred Vendor", "preferredVendor"], ["Status", "status"],
];

const cell = (v) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function toCsv(items) {
  const rows = items.map((it) => ({
    ...it, salesAccountCode: it.salesAccount?.code ?? "", purchaseAccountCode: it.purchaseAccount?.code ?? "",
    sellable: it.sellable ? "Yes" : "No", purchasable: it.purchasable ? "Yes" : "No", status: it.isActive ? "Active" : "Inactive",
  }));
  return [COLUMNS.map(([h]) => h).join(","), ...rows.map((r) => COLUMNS.map(([, k]) => cell(r[k])).join(","))].join("\r\n");
}

/** Minimal CSV parser (quoted fields, "" escapes, CRLF). */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i += 1; } else if (ch === '"') quoted = false; else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const yes = (v) => /^(y|yes|true|1)$/i.test(String(v ?? "").trim());
const TAX_WORDS = { taxable: "taxable", "non-taxable": "non_taxable", non_taxable: "non_taxable", exempt: "non_taxable", "out of scope": "out_of_scope", out_of_scope: "out_of_scope", "non-gst supply": "non_gst", non_gst: "non_gst" };

function rowsFromCsv(text) {
  const [head, ...body] = parseCsv(text.replace(/^﻿/, ""));
  if (!head) return [];
  const index = Object.fromEntries(COLUMNS.map(([h, k]) => [k, head.findIndex((c) => c.trim().toLowerCase() === h.toLowerCase())]));
  const get = (r, k) => (index[k] >= 0 ? String(r[index[k]] ?? "").trim() : "");
  return body.map((r) => ({
    name: get(r, "name"),
    type: /^goods$/i.test(get(r, "type")) ? "goods" : "service",
    unit: get(r, "unit").toLowerCase(),
    hsnSac: get(r, "hsnSac"),
    taxPreference: TAX_WORDS[get(r, "taxPreference").toLowerCase()] ?? "taxable",
    exemptionReason: get(r, "exemptionReason"),
    gstRate: get(r, "gstRate") || "18",
    interGstRate: get(r, "interGstRate") || get(r, "gstRate") || "18",
    sellable: index.sellable >= 0 ? yes(get(r, "sellable")) : Boolean(get(r, "salesAccountCode")),
    sellingPrice: get(r, "sellingPrice"),
    salesAccountCode: get(r, "salesAccountCode"),
    salesDescription: get(r, "salesDescription"),
    purchasable: index.purchasable >= 0 ? yes(get(r, "purchasable")) : Boolean(get(r, "purchaseAccountCode")),
    costPrice: get(r, "costPrice"),
    purchaseAccountCode: get(r, "purchaseAccountCode"),
    purchaseDescription: get(r, "purchaseDescription"),
    preferredVendor: get(r, "preferredVendor"),
  }));
}

function download(name, text) {
  const url = URL.createObjectURL(new Blob(["﻿", text], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function ImportDialog({ open, onClose }) {
  const router = useRouter();
  const fileRef = useRef(null);
  const [rows, setRows] = useState([]);
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const close = () => { setRows([]); setResult(null); setMessage(""); onClose(); };
  const read = async (file) => {
    setResult(null);
    if (!file) return setRows([]);
    const parsed = rowsFromCsv(await file.text());
    setRows(parsed);
    setMessage(parsed.length ? "" : "No rows found. Use the template's header row.");
  };
  const run = () => start(async () => {
    const r = await importItemsAction(rows);
    if (!r.ok) return setMessage(r.message);
    setResult(r.data);
    router.refresh();
  });
  return (
    <Dialog
      open={open}
      onClose={close}
      title="Import Items"
      size="lg"
      footer={(
        <>
          <Button variant="secondary" onClick={() => download("items-import-template.csv", toCsv([]))}>Download template</Button>
          <Button variant="secondary" onClick={close}>Close</Button>
          {!result && <Button variant="primary" loading={pending} disabled={!rows.length} onClick={run}>Import {rows.length || ""} item{rows.length === 1 ? "" : "s"}</Button>}
        </>
      )}
    >
      <p className="text-sm text-ink-soft">Upload a CSV with the template&apos;s columns (max 500 rows). Account codes come from the Chart of Accounts; each row is checked like the New Item form.</p>
      <input ref={fileRef} type="file" accept=".csv,text/csv" className="mt-3 block text-sm" onChange={(e) => read(e.target.files?.[0])} />
      {message && <p className="mt-2 text-sm text-danger-ink">{message}</p>}
      {rows.length > 0 && !result && <p className="mt-2 text-sm text-ink">{rows.length} row{rows.length === 1 ? "" : "s"} ready: {rows.slice(0, 5).map((r) => r.name || "(no name)").join(", ")}{rows.length > 5 ? "…" : ""}</p>}
      {result && (
        <div className="mt-3 text-sm">
          <p className="font-medium text-ink">{result.created} imported, {result.failed} failed.</p>
          <ul className="mt-2 max-h-60 space-y-0.5 overflow-auto text-xs">
            {result.results.filter((r) => !r.ok).map((r) => <li key={r.row} className="text-danger-ink">Row {r.row} {r.name ? `(${r.name})` : ""}: {r.message}</li>)}
          </ul>
        </div>
      )}
    </Dialog>
  );
}

function ValidateDialog({ open, onClose, invalid, canEdit }) {
  const router = useRouter();
  const { notify } = useToast();
  const [list, setList] = useState(invalid);
  const [fixes, setFixes] = useState({});
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const save = () => start(async () => {
    const payload = list.filter((r) => fixes[r.id]?.trim()).map((r) => ({ id: r.id, name: r.name, hsnSac: fixes[r.id].trim() }));
    const res = await fixHsnSacAction(payload);
    setList(res.data ?? list);
    setFixes({});
    setMessage(res.ok ? "" : res.message);
    if (res.ok) notify(`${payload.length} code${payload.length === 1 ? "" : "s"} updated.`);
    router.refresh();
  });
  const filled = list.filter((r) => fixes[r.id]?.trim()).length;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Validate HSN/SACs in Bulk (${filled} out of ${list.length} updated)`}
      size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button>{canEdit && <Button variant="primary" loading={pending} disabled={!filled} onClick={save}>Save</Button>}</>}
    >
      <p className="text-sm text-ink-soft">The HSN/SAC codes of the items below are invalid. Type the correct code for each.</p>
      <div className="mt-3 overflow-auto rounded-md border border-line">
        <table className="w-full text-sm">
          <thead className="bg-surface text-xs uppercase text-ink-muted">
            <tr><th className="px-3 py-2 text-left">Items</th><th className="px-3 py-2 text-left">Invalid HSN/SAC code</th><th className="px-3 py-2 text-left">Valid HSN/SAC code</th></tr>
          </thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={3} className="px-3 py-4 text-center text-ink-muted">No invalid HSN/SAC codes found</td></tr>}
            {list.map((r) => (
              <tr key={r.id} className="border-t border-line align-top">
                <td className="px-3 py-2">{r.name}<div className="text-xs text-ink-muted">{r.type === "goods" ? "Goods" : "Service"}</div></td>
                <td className="px-3 py-2">{r.hsnSac}<div className="text-xs text-danger-ink">{r.problem}</div></td>
                <td className="px-3 py-2"><Input disabled={!canEdit} value={fixes[r.id] ?? ""} onChange={(e) => setFixes((f) => ({ ...f, [r.id]: e.target.value }))} inputMode="numeric" maxLength={8} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {message && <p className="mt-2 text-sm text-danger-ink">{message}</p>}
    </Dialog>
  );
}

/** The ⋯ menu on the Items list, like Zoho: Sort by, Import, Export, Validate HSN/SAC. */
export function ItemsToolbar({ items, sort, sortLinks, invalid, canAdd, canEdit }) {
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState(null);
  const SORTS = [["name", "Name"], ["rate", "Rate"], ["purchase_rate", "Purchase Rate"], ["hsn", "HSN/SAC"], ["created", "Last Created"]];
  return (
    <div className="relative">
      <Button variant="secondary" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-label="More options">⋯</Button>
      {menu && (
        <div className="absolute right-0 top-11 z-30 w-56 rounded-md border border-line bg-canvas py-1 shadow-lg" onMouseLeave={() => setMenu(false)}>
          <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase text-ink-muted">Sort by</p>
          {SORTS.map(([v, l]) => (
            <a key={v} href={sortLinks[v]} className="flex justify-between px-3 py-1.5 text-sm hover:bg-surface">{l}{sort === v && <span className="text-brand-700">✓</span>}</a>
          ))}
          <div className="my-1 border-t border-line" />
          {canAdd && <button type="button" onClick={() => { setMenu(false); setDialog("import"); }} className="block w-full px-3 py-2 text-left text-sm hover:bg-surface">Import Items</button>}
          <button type="button" onClick={() => { setMenu(false); download(`items-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(items)); }} className="block w-full px-3 py-2 text-left text-sm hover:bg-surface">Export Items (CSV)</button>
          <button type="button" onClick={() => { setMenu(false); setDialog("validate"); }} className="block w-full px-3 py-2 text-left text-sm hover:bg-surface">
            Validate HSN/SAC{invalid.length ? <span className="ml-2 rounded-full bg-danger-bg px-1.5 text-xs text-danger-ink">{invalid.length}</span> : null}
          </button>
        </div>
      )}
      {dialog === "import" && <ImportDialog open onClose={() => setDialog(null)} />}
      {dialog === "validate" && <ValidateDialog open onClose={() => setDialog(null)} invalid={invalid} canEdit={canEdit} />}
    </div>
  );
}
