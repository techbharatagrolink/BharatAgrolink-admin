"use client";

import { useMemo, useState, useEffect } from "react";
import { AgDataGrid, isColumnSortable } from "./ag-data-grid";
import { applyColumnFilters } from "./column-filter";
import { useTableColumns } from "./use-table-columns";
import dynamic from "next/dynamic";
import { preloadQuickView } from "./record/record-cache";
// Loaded on first open only.
const QuickView = dynamic(() => import("./record/quick-view").then((m) => m.QuickView), { ssr: false });
/** Clicks on links, buttons, checkboxes or form fields inside a row keep their own behaviour. */
const interactive = (target) => Boolean(target?.closest?.("a, button, input, select, textarea, label, [role=button], [role=menuitem], [role=checkbox], .ag-header"));

const noop = () => {};
const none = [];
const empty = {};
const same = (row) => row;
const serial = (i) => i + 1;

/**
 * The shared AG Grid (Zoho-style) look for screens that build their own table rows — Bulk orders,
 * Payment attempts, Manage role and other hand-made lists. The screen keeps its data, state and
 * actions; each column just says how to draw a cell:
 *
 *   <GridTable rowKey="id" rows={rows} columns={[
 *     { key: "order", label: "Order", render: (row, index) => <Link …>{row.orderId}</Link> },
 *     { key: "amount", label: "Amount", align: "right", render: (row) => inr(row.amount) },
 *     { key: "actions", label: "Actions", width: 140, render: (row) => <Button onClick={…} /> },
 *   ]} />
 *
 * Column options: key, label, header() (custom header content, e.g. a select-all checkbox),
 * render(row, index), align ("right"), width (px, fixed), wrap (allow
 * line breaks — on by default for text in the grid). Cells are re-drawn on every render of the
 * screen, so spinners, permissions and other live state show up as before. `rowKey` is a field name
 * or (row, index) => key; it is combined with the position, so repeated keys never clash.
 */
export function GridTable({
  id, // optional: names this table on its page for the session's column choice (defaults to its column keys)
  columns,
  rows = [],
  rowKey = "id",
  dense = true,
  onRowClick,
  sortable = true,
  columnFilters = true,
  // Opt-in row checkboxes. `selectionBar(selectedRows, clear)` draws the actions shown above the table while any
  // row is ticked (e.g. Copy / Export selected). Off by default: other screens are unchanged.
  selectable = false,
  selectionBar,
  // false: Choose Columns lasts only until the page is reloaded (column widths, filters and sorting always reset then).
  rememberColumns = true,
  // Row click opens a quick view (pop-up) of the row, unless the screen has its own row click (onRowClick).
  quickView = true,
  fitColumns = false,
}) {
  const [selected, setSelected] = useState([]);
  const [quickIndex, setQuickIndex] = useState(null);
  // Performance (subtask 8): download the quick view's code while the page is idle, so the first click opens it at once.
  useEffect(() => {
    if (!quickView) return undefined;
    const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 1500));
    const cancel = window.cancelIdleCallback ?? clearTimeout;
    const handle = idle(preloadQuickView);
    return () => cancel(handle);
  }, [quickView]);

  const [sortField, setSortField] = useState("");
  const [sortDir, setSortDir] = useState("");
  const [colFilters, setColFilters] = useState({});

  const sortBy = (col) => {
    if (!sortable || !isColumnSortable(col)) return;
    const key = col.key;
    if (sortField !== key) {
      setSortField(key);
      setSortDir("asc");
    } else if (sortDir === "asc") {
      setSortDir("desc");
    } else {
      setSortField("");
      setSortDir("");
    }
  };

  // Column menu Sort Ascending / Descending ("" clears).
  const setSort = (key, dir) => {
    setSortField(dir ? key : "");
    setSortDir(dir || "");
  };

  const setColFilter = (key, value) => {
    setColFilters((curr) => ({ ...curr, [key]: value }));
  };

  const filteredRows = useMemo(() => {
    if (!columnFilters) return rows ?? [];
    return applyColumnFilters(rows ?? [], columns, colFilters);
  }, [rows, columns, colFilters, columnFilters]);

  const sortedRows = useMemo(() => {
    if (!sortField || !sortDir) return filteredRows;
    const col = columns.find((c) => c.key === sortField);
    return [...filteredRows].sort((a, b) => {
      let va = a[sortField];
      let vb = b[sortField];
      if (col?.sortValue) {
        va = col.sortValue(a);
        vb = col.sortValue(b);
      }
      if (typeof va === "number" && typeof vb === "number") {
        return sortDir === "asc" ? va - vb : vb - va;
      }
      return sortDir === "asc"
        ? String(va ?? "").localeCompare(String(vb ?? ""), undefined, { numeric: true })
        : String(vb ?? "").localeCompare(String(va ?? ""), undefined, { numeric: true });
    });
  }, [filteredRows, sortField, sortDir, columns]);

  // With checkboxes, a row's id comes from its place in `rows` (not in the sorted / filtered view), so a ticked row
  // stays ticked when the table is sorted or filtered.
  const position = useMemo(() => (selectable ? new Map((rows ?? []).map((row, i) => [row, i])) : null), [rows, selectable]);
  const data = useMemo(
    () =>
      sortedRows.map((row, index) => {
        const key = typeof rowKey === "function" ? rowKey(row, index) : row?.[rowKey];
        return { __id: `${key ?? ""}|${position ? position.get(row) : index}`, __row: row, __index: index };
      }),
    [sortedRows, rowKey, position],
  );
  // Ticks of rows that are no longer in the table (new data, another period) are dropped.
  const liveSelected = useMemo(() => {
    if (!selectable || !selected.length) return none;
    const ids = new Set(data.map((d) => d.__id));
    return selected.filter((id) => ids.has(id));
  }, [selectable, selected, data]);
  const visibleIds = useMemo(() => data.map((d) => d.__id), [data]);
  const selectedRows = useMemo(() => {
    if (!liveSelected.length) return none;
    const want = new Set(liveSelected);
    return data.filter((d) => want.has(d.__id)).map((d) => d.__row);
  }, [data, liveSelected]);
  const clearSelection = () => setSelected([]);

  // Column layout only changes when keys / labels / widths change — the grid keeps its sizing otherwise.
  const layout = JSON.stringify(
    columns.map(({ key, label, align, width, wrap, growable, sortable: colSortable, filter, pin }) => ({
      key,
      growable,
      filter,
      pin,
      label: typeof label === "string" ? label : "",
      align,
      width,
      wrap,
      sortable: colSortable ?? sortable,
    }))
  );
  const allMeta = useMemo(() => JSON.parse(layout), [layout]);

  // Columns shown (⋮ Choose Columns / Reset Columns), kept for this session like every admin table. A page can
  // have several hand-built tables, so each one is told apart by its column keys unless the screen passes `id`.
  const { hidden, setHidden, reset } = useTableColumns(id ?? `cols:${allMeta.map((c) => c.key).join(",")}`, allMeta, false, { persist: rememberColumns });
  const meta = useMemo(() => {
    const shown = allMeta.filter((c) => !hidden.includes(c.key));
    return shown.length ? shown : allMeta;
  }, [allMeta, hidden]);
  // Checkbox and action-button columns always stay; the rest can be hidden.
  const choosable = useMemo(() => allMeta.filter((c) => c.label && !/^(actions?|select)$/i.test(c.key)), [allMeta]);
  const toggleColumn = (key, show) => setHidden((h) => (show ? h.filter((k) => k !== key) : [...new Set([...h, key])]));

  const byKey = new Map(columns.map((c) => [c.key, c]));
  const renderHeader = (key) => byKey.get(key)?.header?.();
  const renderCell = (key, d) => {
    const column = byKey.get(key);
    if (column?.render) return column.render(d.__row, d.__index);
    const value = d.__row?.[key];
    return value == null || value === "" ? <span className="text-ink-muted">—</span> : String(value);
  };

  const grid = (
    <AgDataGrid
      rows={data}
      columns={meta}
      rowKey="__id"
      dense={dense}
      pending={false}
      showSelection={selectable}
      showSerial={false}
      hasRowActions={false}
      selected={selectable ? liveSelected : none}
      setSelected={selectable ? setSelected : noop}
      pageIds={selectable ? visibleIds : none}
      allChecked={selectable && visibleIds.length > 0 && visibleIds.every((id) => liveSelected.includes(id))}
      sortField={sortField}
      sortDir={sortDir}
      sortBy={sortBy}
      columnFilters={columnFilters}
      colFilters={colFilters}
      setColFilter={setColFilter}
      picks={empty}
      pickLine={noop}
      viewOf={same}
      serialOf={serial}
      actionsFor={() => none}
      onTrigger={noop}
      renderCell={renderCell}
      renderHeader={renderHeader}
      onRowClicked={
        onRowClick
          ? (d) => onRowClick(d.__row, d.__index)
          : quickView
            ? (d, event) => {
                if (interactive(event?.target)) return;
                const i = data.findIndex((r) => r.__id === d.__id);
                if (i >= 0) setQuickIndex(i);
              }
            : undefined
      }
      filterRows={columnFilters ? rows : undefined}
      setSort={sortable ? setSort : undefined}
      allColumns={choosable.length > 1 ? choosable : undefined}
      hiddenKeys={hidden}
      onToggleColumn={toggleColumn}
      onResetColumns={reset}
      fitColumns={fitColumns}
    />
  );
  const quick =
    quickIndex != null && data[quickIndex] ? (
      <QuickView
        row={data[quickIndex].__row ?? {}}
        columns={allMeta}
        keyKeys={meta.map((c) => c.key)}
        renderValue={(c) => renderCell(c.key, data[quickIndex])}
        position={`${quickIndex + 1} of ${data.length}`}
        onPrev={quickIndex > 0 ? () => setQuickIndex(quickIndex - 1) : undefined}
        onNext={quickIndex < data.length - 1 ? () => setQuickIndex(quickIndex + 1) : undefined}
        onClose={() => setQuickIndex(null)}
      />
    ) : null;
  if (!selectable)
    return (
      <>
        {grid}
        {quick}
      </>
    );
  return (
    <>
      {selectedRows.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-brand-50 px-3 py-2 text-sm" role="status">
          <span className="font-medium text-brand-700">
            {selectedRows.length} {selectedRows.length === 1 ? "row" : "rows"} selected
          </span>
          {selectionBar?.(selectedRows, clearSelection)}
          <button type="button" onClick={clearSelection} className="ml-auto rounded px-2 py-1 text-xs font-medium text-ink-soft hover:bg-surface hover:text-ink">
            Clear selection
          </button>
        </div>
      )}
      {grid}
      {quick}
    </>
  );
}
