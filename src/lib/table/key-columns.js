/*
 * Essential key information in table rows (Universal Table, subtask 2).
 *
 * A row shows only the columns that identify and qualify a record; every other column stays available under
 * "Columns" (and in exports), hidden by default. One rule for every table, so all lists look and read alike:
 *
 *   1. A resource can name its key columns: `keyColumns: ["orderId", "customer", "status"]`, or `keyColumn: true` on a
 *      column. Those are shown, the rest hidden.
 *   2. Otherwise the key columns are picked automatically, at most KEY_COLUMN_LIMIT, in this priority:
 *      identity (first / emphasised column) → status → main amount → contact → main date → name-like columns
 *      (customer, seller, product, order, invoice …) → the rest in their original order.
 *   3. A column that already sets `hidden` (true or false) keeps it: the author's choice always wins.
 *
 * The original column order is kept. A user's own choice in the Columns picker (saved per table) still wins over
 * these defaults; "Reset Columns" returns to them.
 */

export const KEY_COLUMN_LIMIT = 7;

const NAME_LIKE = /\b(name|title|customer|buyer|seller|vendor|company|product|item|order|invoice|awb|sku|lead|user|mobile|phone)\b/i;
const AMOUNT_LIKE = /\b(amount|total|value|price|revenue|payable|paid|balance|mrp|cost|fee|gmv)\b/i;

const labelOf = (c) => `${c.key ?? ""} ${typeof c.label === "string" ? c.label : ""}`;

/** Priority of a column for the key set (higher = more essential); `null` = never auto-picked. */
function priority(c, i) {
  if (c.type === "hidden" || c.type === "html" || c.type === "textarea") return null;
  if (i === 0 || c.emphasis) return 100;
  if (c.type === "status" || c.type === "badge" || /\bstatus\b/i.test(labelOf(c))) return 90;
  if (c.type === "currency" || AMOUNT_LIKE.test(labelOf(c))) return 80;
  if (c.type === "mobile" || c.type === "email") return 70;
  if (c.type === "date" || c.type === "datetime") return 60;
  if (NAME_LIKE.test(labelOf(c))) return 50;
  if (c.type === "image") return 10;
  return 30;
}

/**
 * Returns `columns` with `hidden: true` on every non-key column (new array; the input is not changed).
 * options.keys: explicit key column keys (resource `keyColumns`); options.limit: how many to auto-pick.
 */
export function withKeyColumns(columns, { keys, limit = KEY_COLUMN_LIMIT } = {}) {
  if (!Array.isArray(columns) || !columns.length) return columns;
  const explicit = new Set([...(keys ?? []), ...columns.filter((c) => c.keyColumn === true).map((c) => c.key)]);

  let keep;
  if (explicit.size) {
    keep = explicit;
  } else {
    // Columns the author already decided on are not counted against the limit.
    const open = columns.filter((c) => c.hidden === undefined);
    const visibleByAuthor = columns.filter((c) => c.hidden === false).length;
    const room = Math.max(1, limit - visibleByAuthor);
    if (open.length <= room) return columns;
    // Two statuses, one amount and one date are enough for a line item; extra ones drop below the name-like
    // columns (an order list has five status-type columns, but the row needs the customer and the date more).
    let status = 0;
    let amount = 0;
    let date = 0;
    const ranked = open
      .map((c) => {
        let p = priority(c, columns.indexOf(c));
        if (p === 90 && status++ > 1) p = 25;
        if (p === 80 && amount++ > 0) p = 40;
        if (p === 60 && date++ > 0) p = 20;
        return { c, p, i: columns.indexOf(c) };
      })
      .filter((x) => x.p != null)
      .sort((a, b) => b.p - a.p || a.i - b.i);
    keep = new Set(ranked.slice(0, room).map((x) => x.c.key));
  }

  return columns.map((c) => {
    if (c.hidden !== undefined) return c;
    return keep.has(c.key) ? c : { ...c, hidden: true };
  });
}

/** The key column keys a table shows by default (for quick view / tests). */
export function keyColumnKeys(columns, options) {
  return withKeyColumns(columns, options)
    .filter((c) => !c.hidden)
    .map((c) => c.key);
}
