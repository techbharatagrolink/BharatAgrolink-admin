import Link from "next/link";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/states";
import { StaticGrid } from "@/components/data-table/static-grid";
import { ExportBar, ExportButton } from "@/components/data-table/export-button";
import { ColumnsButton } from "@/components/data-table/columns-button";
import { exportMatrix, plainValue, textOf } from "@/lib/csv";
import { CardsQuickView } from "@/components/data-table/record/cards-quick-view";

/** Preset buttons; when the page shows a custom range (the global date in the top bar), `label` is shown as the active one. */
export function RangeSwitch({ pathname, ranges, active, label }) {
  const custom = active && !ranges.some((r) => r.value === active);
  return (
    <nav aria-label="Date range" className="inline-flex flex-wrap rounded-lg border border-line bg-surface p-0.5">
      {custom && label && (
        <span aria-current="true" title="Set by the date in the top bar" className="rounded-md bg-brand-600 px-2.5 py-2.5 text-small font-medium whitespace-nowrap text-brand-fg sm:py-1">
          {label}
        </span>
      )}
      {ranges.map((r) => (
        <Link
          key={r.value}
          href={`${pathname}?range=${r.value}`}
          scroll={false}
          aria-current={r.value === active ? "true" : undefined}
          className={cn("rounded-md px-2.5 py-2.5 text-small sm:py-1 font-medium whitespace-nowrap", r.value === active ? "bg-brand-600 text-brand-fg" : "text-ink-muted hover:text-ink")}
        >
          {r.label}
        </Link>
      ))}
    </nav>
  );
}

export function AlertList({ alerts }) {
  const tone = { danger: "bg-danger", warning: "bg-warning-ink", info: "bg-info-ink" };
  return (
    <ul className="divide-y divide-line">
      {alerts.map((a) => (
        <li key={a.id}>
          <Link href={a.href} className="flex items-start gap-3 px-4 py-3 hover:bg-surface-muted">
            <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", a.count ? tone[a.tone] : "bg-line-strong")} aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-ink">{a.title}</span>
              {a.hint && <span className="block truncate text-xs text-ink-muted">{a.hint}</span>}
            </span>
            <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular", a.count ? "bg-neutral-bg text-ink" : "text-ink-muted")}>{a.count}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * Export value of a MiniTable cell when the page gives no `exportColumns`: a plain number stays a number
 * (₹ 1,234 -> 1234) when the cell shows it, otherwise the cell's text, otherwise the raw field.
 */
function cellExportValue(column, row) {
  if (column.exportValue) return column.exportValue(row);
  const raw = row[column.key];
  if (!column.render) return raw;
  const text = textOf(column.render(row));
  if (typeof raw === "number" && Number.isFinite(raw) && /\d/.test(text)) return raw;
  return text || plainValue(raw);
}

/**
 * Compact table. `exportName` adds an Export (CSV) bar above it with these rows: pass it only for admins who
 * may export (`canExport(user)`), as the rows are handed to the browser for the file. `exportColumns`
 * ([{ label, value(row) }]) sets the file's columns; otherwise each column's cell is used (see cellExportValue).
 * `selectable` adds row checkboxes on the desktop table, with Copy / Export selected for the ticked rows.
 * `empty` is a line of text or a ready element (an EmptyState).
 * `columnsButton` adds the main tables' Columns button (choose the columns shown) beside Export, on the desktop table.
 */
export function MiniTable({ columns, rows, empty = "No records.", exportName, exportColumns, selectable = false, remember = true, columnsButton = false }) {
  if (!rows.length) return typeof empty === "string" ? <p className="px-4 py-6 text-center text-sm text-ink-muted">{empty}</p> : empty;
  const sheet = exportName || selectable
    ? exportMatrix(
        exportColumns ?? columns.filter((c) => c.export !== false).map((c) => ({ label: typeof c.label === "string" ? c.label : c.key, value: (row) => cellExportValue(c, row) })),
        rows,
      )
    : null;
  const [lead, ...others] = columns;
  // Phone cards (same style as the main tables): a "Status" column rides in the card header,
  // the rest are label-left / value-right lines in a soft panel (long text keeps a full-width block).
  const statusCol = others.find((c) => c.key === "status" || (typeof c.label === "string" && c.label.toLowerCase() === "status"));
  const rest = others.filter((c) => c !== statusCol);
  const cell = (c, row) => (c.render ? c.render(row) : (row[c.key] ?? "—"));

  return (
    <>
      {columnsButton ? (
        // One bar: Columns (desktop table only) and Export. Without Export it is hidden on phones (cards have no columns).
        <div className={cn("items-center justify-end gap-2 border-b border-line px-3 py-2", exportName ? "flex" : "hidden md:flex")}>
          <span className="hidden md:inline-flex">
            <ColumnsButton columns={columns.map(({ key, label }) => ({ key, label: typeof label === "string" ? label : "" }))} persist={remember} />
          </span>
          {sheet && exportName && <ExportButton size="xs" name={exportName} headers={sheet.headers} matrix={sheet.rows} />}
        </div>
      ) : (
        sheet && exportName && <ExportBar name={exportName} headers={sheet.headers} matrix={sheet.rows} />
      )}
      <ul className="divide-y divide-line md:hidden">
        {/* Phone cards open the same quick view as the desktop rows (cells drawn here). */}
        <CardsQuickView
          anchor="li"
          columns={columns.map(({ key, label }) => ({ key, label: typeof label === "string" ? label : "" }))}
          rows={rows.map((row) => ({ cells: Object.fromEntries(columns.map((c) => [c.key, cell(c, row)])) }))}
        />
        {rows.map((row, i) => (
          <li key={`${row.id ?? "row"}-${i}`} data-qv-index={i} className="cursor-pointer px-3 py-3 active:bg-surface-muted sm:px-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 font-medium break-words text-ink">{cell(lead, row)}</div>
              {statusCol && <div className="shrink-0 text-right">{cell(statusCol, row)}</div>}
            </div>
            {rest.length > 0 && (
              <dl className="mt-2 grid gap-x-6 rounded-lg bg-surface-muted/60 px-3 py-1 text-table sm:grid-cols-2">
                {rest.map((c) =>
                  c.wrap ? (
                    <div key={c.key} className="min-w-0 border-b border-line/60 py-1.5 last:border-0 sm:col-span-2">
                      <dt className="text-small text-ink-muted">{c.label}</dt>
                      <dd className="mt-0.5 min-w-0 break-words text-ink [&_.truncate]:whitespace-normal">{cell(c, row)}</dd>
                    </div>
                  ) : (
                    <div key={c.key} className="flex min-w-0 items-start justify-between gap-3 border-b border-line/60 py-1.5 last:border-0">
                      <dt className="max-w-[40%] shrink-0 pt-px text-small leading-snug font-semibold text-ink-soft">{c.label}</dt>
                      <dd className="flex min-w-0 flex-1 flex-col items-end text-right leading-snug break-words text-ink [&_.truncate]:whitespace-normal">{cell(c, row)}</dd>
                    </div>
                  ),
                )}
              </dl>
            )}
          </li>
        ))}
      </ul>
      {/* Desktop: the shared AG Grid look. Cells are drawn here (server or client) and handed over as
          finished elements, because server pages can't pass render functions to a client component. */}
      <div className="group/grid hidden md:block">
        {/* The grid is drawn in the browser, a second or two after the page: until then show that rows are coming, not an empty card. */}
        <div className="space-y-4 px-4 pt-4 group-has-[.ag-root]/grid:hidden" role="status" aria-label="Loading the table">
          {rows.slice(0, 6).map((row, i) => <Skeleton key={i} className="h-4 w-full" />)}
        </div>
        <StaticGrid
          columns={columns.map(({ key, label, align, wrap, width, growable }) => ({ key, label: typeof label === "string" ? label : "", align, wrap, width, growable }))}
          rows={rows.map((row, i) => ({
            __key: `${row.id ?? "row"}-${i}`,
            cells: Object.fromEntries(columns.map((c) => [c.key, c.render ? c.render(row) : (row[c.key] ?? null)])),
            // plain text for the header filter / sort where the cell is a component the grid cannot read (e.g. Traffic Source)
            texts: Object.fromEntries(columns.filter((c) => c.exportValue).map((c) => [c.key, plainValue(c.exportValue(row))])),
          }))}
          selectable={selectable}
          sheet={selectable ? sheet : undefined}
          exportName={selectable ? exportName : undefined}
          rememberColumns={remember}
        />
      </div>
    </>
  );
}
