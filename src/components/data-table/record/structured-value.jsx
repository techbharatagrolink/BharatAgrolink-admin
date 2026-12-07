import { itemFields, itemName, readablePrimitive } from "@/lib/format-structured";

/*
 * Nested data shown for people, never as raw JSON: a list of items as small cards (name on top, the other fields
 * as "Label: value" lines), one object as "Label: value" lines, a list of plain values as "a, b, c".
 * Works in server and client components (no hooks).
 */
export function StructuredValue({ value }) {
  if (Array.isArray(value)) {
    if (!value.length) return <span className="text-ink-muted">—</span>;
    if (value.every((v) => v == null || typeof v !== "object")) return value.map(readablePrimitive).filter(Boolean).join(", ");
    return (
      <ul className="grid gap-2 sm:grid-cols-2">
        {value.map((item, i) => (
          <li key={i} className="min-w-0 rounded-lg border border-line bg-surface-muted/50 px-3 py-2">
            <Item item={item} />
          </li>
        ))}
      </ul>
    );
  }
  if (value && typeof value === "object") return <Item item={value} showName={false} />;
  return readablePrimitive(value) || <span className="text-ink-muted">—</span>;
}

function Item({ item, showName = true }) {
  if (!item || typeof item !== "object") return readablePrimitive(item);
  const name = showName ? itemName(item) : "";
  const nameKey = name ? ["name", "label", "title", "productName", "sku", "code", "id"].find((k) => item[k] != null && readablePrimitive(item[k]) === name) : null;
  const fields = itemFields(item, { skip: nameKey ? [nameKey] : [] });
  return (
    <div className="min-w-0">
      {name ? <p className="text-sm font-semibold break-words text-ink">{name}</p> : null}
      {fields.length ? (
        <dl className="mt-0.5 space-y-0.5">
          {fields.map(([label, text]) => (
            <div key={label} className="flex min-w-0 gap-1.5 text-xs">
              <dt className="shrink-0 text-ink-muted">{label}:</dt>
              <dd className="min-w-0 break-words text-ink-soft">{text}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
