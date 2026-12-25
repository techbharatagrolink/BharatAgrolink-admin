"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useCanExport } from "@/components/admin/shell/admin-user";
import { csvText, downloadCsv, downloadXlsx, exportFileName } from "@/lib/csv";

/*
 * Export on every Accounts page (task #140): reads the tables shown on the page (head, body and totals rows) and saves
 * them as CSV or Excel. Several tables go one under the other, each under its heading. Amounts like "₹1,234.50" or
 * "(1,234.50)" become numbers in Excel. Exports what is on screen: a paged list exports the page shown.
 * Same rule as the other Export buttons: only roles that may export see it.
 */

const clean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const MONEY = /^\(?-?₹?\s?-?[\d,]+(\.\d+)?\)?$/;

function cellValue(text) {
  const t = clean(text);
  if (!t || !MONEY.test(t) || !/\d/.test(t)) return t;
  // ids, UTRs, phone numbers stay text (leading zeros, long digit runs)
  if (/^\d+$/.test(t) && (t.length > 9 || t.startsWith("0"))) return t;
  const neg = t.startsWith("(") || t.includes("-");
  const n = Number(t.replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? (neg ? -n : n) : t;
}

function rowCells(tr) {
  const out = [];
  for (const c of tr.cells) {
    out.push(cellValue(c.innerText));
    for (let i = 1; i < (c.colSpan || 1) && i < 20; i += 1) out.push("");
  }
  return out;
}

function headingOf(table) {
  // the nearest heading above the table, for a page with several tables
  let el = table;
  for (let up = 0; up < 6 && el; up += 1) {
    let p = el.previousElementSibling;
    while (p) {
      const h = p.matches?.("h1,h2,h3,h4") ? p : p.querySelector?.("h1,h2,h3,h4");
      if (h && clean(h.innerText)) return clean(h.innerText);
      p = p.previousElementSibling;
    }
    el = el.parentElement;
  }
  return "";
}

function readTables() {
  const root = document.getElementById("admin-main") ?? document.body;
  const tables = [...root.querySelectorAll("table")].filter((t) => t.offsetParent !== null && !t.closest("[data-no-export]"));
  const sheets = [];
  for (const t of tables) {
    const headRows = t.tHead ? [...t.tHead.rows] : [];
    const bodyRows = [...t.tBodies].flatMap((b) => [...b.rows]);
    const footRows = t.tFoot ? [...t.tFoot.rows] : [];
    let headers = headRows.length ? rowCells(headRows[headRows.length - 1]).map(String) : [];
    let rows = [...bodyRows, ...footRows].map(rowCells).filter((r) => r.some((v) => v !== ""));
    if (!headers.length && rows.length) { headers = rows[0].map(String); rows = rows.slice(1); }
    if (rows.length) sheets.push({ title: headingOf(t), headers, rows });
  }
  return sheets;
}

export function PageExport() {
  const allowed = useCanExport();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  if (!allowed) return null;

  const run = async (format) => {
    setOpen(false);
    const sheets = readTables();
    if (!sheets.length) return notify({ message: "There is no table on this page to export.", tone: "info" });
    const width = Math.max(...sheets.map((s) => Math.max(s.headers.length, ...s.rows.map((r) => r.length))));
    const pad = (r) => [...r, ...Array(Math.max(0, width - r.length)).fill("")];
    let headers;
    let rows;
    if (sheets.length === 1) {
      headers = pad(sheets[0].headers);
      rows = sheets[0].rows.map(pad);
    } else {
      headers = pad([clean(document.querySelector("#admin-main h1")?.innerText) || "Export"]);
      rows = [];
      sheets.forEach((s, i) => {
        if (i) rows.push(pad([]));
        if (s.title) rows.push(pad([s.title]));
        rows.push(pad(s.headers), ...s.rows.map(pad));
      });
    }
    const base = clean(document.title.split("|")[0]) || "accounts";
    if (format === "xlsx") await downloadXlsx(exportFileName(base, "xlsx"), headers, rows);
    else downloadCsv(exportFileName(base, "csv"), csvText(headers, rows));
    const n = sheets.reduce((t, s) => t + s.rows.length, 0);
    notify({ message: `Exported ${n} row${n === 1 ? "" : "s"} (${format.toUpperCase()}).`, tone: "success" });
  };

  return (
    <div data-no-export className="fixed bottom-5 right-5 z-40 print:hidden">
      {open && (
        <div className="absolute bottom-11 right-0 w-44 rounded-md border border-line bg-white py-1 shadow-lg">
          <button type="button" onClick={() => run("xlsx")} className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm text-ink hover:bg-surface-muted">
            <FileSpreadsheet className="size-4 text-ink-muted" /> Excel (.xlsx)
          </button>
          <button type="button" onClick={() => run("csv")} className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm text-ink hover:bg-surface-muted">
            <FileText className="size-4 text-ink-muted" /> CSV (.csv)
          </button>
        </div>
      )}
      <button type="button" onClick={() => setOpen((v) => !v)} title="Export the tables on this page"
        className="flex items-center gap-1.5 rounded-full bg-[#408dfb] px-4 py-2 text-sm font-medium text-white shadow-lg hover:bg-[#2f7ae5]">
        <Download className="size-4" aria-hidden /> Export
      </button>
    </div>
  );
}
