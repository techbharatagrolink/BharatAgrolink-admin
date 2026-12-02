"use client";

import { Columns3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/form";
import { Popover } from "@/components/ui/popover";
import { useTableColumns } from "./use-table-columns";

/**
 * The "Columns" button of the main admin tables, for a GridTable / MiniTable drawn elsewhere on the page. It reads and
 * writes the same column choice as that table (same page, same column keys), so ticking a column here hides or shows
 * it there, and the header ⋮ Choose Columns stays in step. `persist` as the table's `rememberColumns`.
 * `columns`: [{ key, label }] in the table's order; at least one column always stays shown.
 */
export function ColumnsButton({ columns, persist = true }) {
  const meta = columns.map(({ key, label }) => ({ key, label }));
  const { hidden, setHidden, reset } = useTableColumns(`cols:${meta.map((c) => c.key).join(",")}`, meta, false, { persist });
  const choosable = meta.filter((c) => c.label && !/^(actions?|select)$/i.test(c.key));
  if (choosable.length < 2) return null;
  const shown = choosable.filter((c) => !hidden.includes(c.key)).length;
  return (
    <Popover
      label="Choose columns"
      panelClassName="w-60"
      trigger={({ toggle, props }) => (
        <Button size="xs" onClick={toggle} {...props}>
          <Columns3 className="size-3.5" aria-hidden /> Columns
        </Button>
      )}
    >
      <div className="max-h-72 space-y-1.5 overflow-y-auto p-3">
        {choosable.map((c) => {
          const on = !hidden.includes(c.key);
          return (
            <Checkbox
              key={c.key}
              label={c.label}
              checked={on}
              // The last shown column cannot be hidden.
              disabled={on && shown <= 1}
              onChange={(e) => setHidden((h) => (e.target.checked ? h.filter((k) => k !== c.key) : [...h, c.key]))}
              className="flex"
            />
          );
        })}
      </div>
      {hidden.length > 0 && (
        <div className="border-t border-line px-3 py-2">
          <button type="button" onClick={reset} className="text-xs font-medium text-brand-700 hover:underline">
            Show all columns
          </button>
        </div>
      )}
    </Popover>
  );
}
