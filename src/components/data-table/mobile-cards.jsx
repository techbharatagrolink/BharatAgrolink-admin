"use client";

import { cn } from "@/lib/utils";

/**
 * The admin panel's phone view of a table (as DataTable draws it below md): one card per row, the lead value and a
 * status badge on top, long values as label / value lines on a muted panel, short figures as 2-up tiles.
 * For screens that draw their own table (GridTable, hand-made tables) and want the same phone look:
 *
 *   <MobileCards rows={rows} rowKey="id"
 *     lead={(row) => row.name} badge={(row) => <Badge …/>}
 *     lines={[{ key: "product", label: "Product", render: (row) => row.product }]}
 *     tiles={[{ key: "total", label: "Total", render: (row) => inr(row.total) }]} />
 *
 * A tile with `wide: true` takes the card's full width (a long heading stays on one line).
 * A line or tile whose render gives null / "" is left out of that card. `className` is added to the list, e.g.
 * "md:hidden" to show the cards on phones only.
 */
export function MobileCards({ rows = [], rowKey = "id", lead, badge, lines = [], tiles = [], rowClassName, className }) {
  const shown = (render, row) => {
    const value = render(row);
    return value == null || value === "" ? null : value;
  };
  return (
    <ul className={cn("divide-y divide-line overflow-hidden rounded-lg border border-line", className)}>
      {rows.map((row, index) => {
        const key = typeof rowKey === "function" ? rowKey(row, index) : row?.[rowKey];
        const rowLines = lines.map((l) => ({ ...l, value: shown(l.render, row) })).filter((l) => l.value != null);
        const rowTiles = tiles.map((t) => ({ ...t, value: shown(t.render, row) })).filter((t) => t.value != null);
        const badgeNode = badge ? badge(row) : null;
        return (
          <li key={`${key ?? ""}|${index}`} className={cn("px-3 py-3", rowClassName?.(row))}>
            <div className="flex items-start gap-2.5">
              <div className="min-w-0 flex-1 font-medium break-words text-ink">{lead(row)}</div>
              {badgeNode && <div className="max-w-[50%] shrink-0 pt-px text-right">{badgeNode}</div>}
            </div>
            {rowLines.length > 0 && (
              <dl className="mt-2.5 rounded-lg bg-surface-muted/60 px-3 py-1 text-table">
                {rowLines.map((l) => (
                  <div key={l.key} className="flex min-w-0 items-start justify-between gap-3 border-b border-line/60 py-1.5 last:border-0">
                    <dt className="max-w-[40%] shrink-0 pt-px text-small leading-snug font-semibold text-ink-soft">{l.label}</dt>
                    <dd className="min-w-0 flex-1 text-right leading-snug break-words text-ink">{l.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {rowTiles.length > 0 && (
              <dl className="mt-2 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line/60 bg-line/60 text-table">
                {rowTiles.map((t) => {
                  const narrow = rowTiles.filter((x) => !x.wide);
                  const lastAlone = !t.wide && narrow.length % 2 === 1 && narrow[narrow.length - 1] === t;
                  return (
                  <div key={t.key} className={cn("min-w-0 bg-surface-muted px-3 py-2", (t.wide || lastAlone) && "col-span-2")}>
                    {/* headings wrap instead of being cut off ("Achieved (orders placed)") */}
                    <dt className="text-small leading-snug font-semibold break-words text-ink-soft">{t.label}</dt>
                    <dd className="mt-0.5 min-w-0 font-medium break-words text-ink tabular-nums">{t.value}</dd>
                  </div>
                  );
                })}
              </dl>
            )}
          </li>
        );
      })}
    </ul>
  );
}
