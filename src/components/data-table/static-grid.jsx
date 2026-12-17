"use client";

import { useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import { plainValue, textOf } from "@/lib/csv";
import { ExportButton } from "./export-button";
import { GridTable } from "./grid-table";

/**
 * GridTable for already-drawn cells. Server pages can't hand render functions to a client component,
 * so MiniTable draws each cell first (on the server or client — wherever it runs) and passes the
 * finished elements here as rows of { __key, cells: { [columnKey]: node } }.
 * Each row also gets the plain text of its cells under the column keys, so the header filter
 * checklist and sorting work on what the table shows.
 *
 * `selectable` adds row checkboxes; while rows are ticked a bar offers Copy (tab-separated, pastes into Excel /
 * Sheets / a message) and, with `sheet` + `exportName`, Export selected (CSV / Excel, export permission only).
 * `sheet` = { headers, rows }: the export values of every row, in the same order as `rows`.
 */
export function StaticGrid({ columns, rows, selectable = false, sheet, exportName, rememberColumns = true }) {
  const withText = useMemo(
    () =>
      (rows ?? []).map((row, i) => {
        const text = {};
        for (const c of columns) {
          const cell = row.cells?.[c.key];
          // the text inside the cell; a component the grid cannot read (e.g. Traffic Source) gives none, so then the
          // screen's own plain value for it (`texts`, from the column's export value)
          const shown = typeof cell === "number" ? cell : textOf(cell);
          const value = shown === "" && row.texts?.[c.key] != null ? row.texts[c.key] : shown;
          text[c.key] = typeof value === "string" && /^-?[\d,]+(\.\d+)?$/.test(value.trim()) ? Number(value.replace(/,/g, "")) : value;
        }
        return { ...text, __key: row.__key, __i: i, cells: row.cells };
      }),
    [rows, columns],
  );
  return (
    <GridTable
      rowKey="__key"
      rows={withText}
      columns={columns.map((c) => ({ ...c, render: (row) => row.cells[c.key] }))}
      selectable={selectable}
      rememberColumns={rememberColumns}
      selectionBar={selectable ? (picked) => <SelectionActions picked={picked} columns={columns} sheet={sheet} exportName={exportName} /> : undefined}
    />
  );
}

/** Copy / Export for the ticked rows (in the order the table shows them). */
function SelectionActions({ picked, columns, sheet, exportName }) {
  const [copied, setCopied] = useState(false);
  // The export values when the screen gave them, else the text on screen.
  const matrix = sheet
    ? { headers: sheet.headers, rows: picked.map((r) => sheet.rows[r.__i]) }
    : { headers: columns.map((c) => c.label), rows: picked.map((r) => columns.map((c) => plainValue(r[c.key]))) };
  const copy = async () => {
    const clean = (v) => String(v ?? "").replace(/[\t\r\n]+/g, " ");
    const text = [matrix.headers, ...matrix.rows].map((row) => row.map(clean).join("\t")).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked (insecure page / permission): nothing to undo.
    }
  };
  return (
    <>
      <button type="button" onClick={copy} className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-xs font-medium text-ink hover:bg-surface-muted">
        {copied ? <Check className="size-3.5 text-success-ink" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
        {copied ? "Copied" : "Copy"}
      </button>
      {exportName && <ExportButton size="xs" name={`${exportName}-selected`} headers={matrix.headers} matrix={matrix.rows} label="Export selected" />}
    </>
  );
}
