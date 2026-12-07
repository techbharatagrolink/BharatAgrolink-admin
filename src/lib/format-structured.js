/*
 * Readable text for nested data (objects / lists of objects) that would otherwise show as raw JSON
 * ({"code":"sales","chargeType":"PERCENT_NRV",...}) or "[object Object]" in tables, quick views and record pages.
 * Plain functions (no JSX), usable on the server, in client components and in exports.
 */

const ACRONYMS = /\b(id|sku|gst|gstin|pan|url|awb|mrp|nrv|cod|hsn|otp|ifsc|upi|seo|kyc|rto|ndr|sla|api|pdf)\b/g;

/** "chargeType" / "charge_type" -> "Charge type"; "skuId" -> "SKU ID". */
export const humanizeKey = (k) =>
  String(k)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase()
    .replace(ACRONYMS, (m) => m.toUpperCase())
    .replace(/^./, (c) => c.toUpperCase());

/** Keys that are plumbing, not information for people. */
export const isPlumbingKey = (k) => /^(__|_)|cloudflareid$|^(version|password|token|hash)$/i.test(String(k));

/** "PERCENT_NRV" -> "Percent NRV"; 888.5399780273438 -> "888.54"; true -> "Yes". */
export function readablePrimitive(v) {
  if (v == null || v === "") return "";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100);
  const s = String(v);
  if (/^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/.test(s)) return s.split("_").map((w, i) => (i === 0 ? w[0] + w.slice(1).toLowerCase() : w)).join(" ");
  return s;
}

/** The name of an item: its name / label / title / sku / code / id. */
export function itemName(o) {
  if (!o || typeof o !== "object") return readablePrimitive(o);
  for (const k of ["name", "label", "title", "productName", "sku", "code", "id"]) if (o[k] != null && o[k] !== "") return readablePrimitive(o[k]);
  return "";
}

/** The fields of an item as [label, text] pairs, nested lists as their items' names, empty ones left out. */
export function itemFields(o, { skip = [] } = {}) {
  if (!o || typeof o !== "object") return [];
  return Object.entries(o)
    .filter(([k, v]) => !skip.includes(k) && !isPlumbingKey(k) && v != null && v !== "" && !(Array.isArray(v) && !v.length))
    .map(([k, v]) => [humanizeKey(k), Array.isArray(v) ? v.map((x) => (typeof x === "object" ? itemName(x) : readablePrimitive(x))).filter(Boolean).join(", ") : typeof v === "object" ? itemName(v) || summarizeValue(v) : readablePrimitive(v)])
    .filter(([, t]) => t !== "");
}

/** One line for a table cell / export: lists of items as their names, an object as "Label: value · …". */
export function summarizeValue(value) {
  if (value == null || value === "") return "";
  if (Array.isArray(value)) return value.map((x) => (x && typeof x === "object" ? itemName(x) || summarizeValue(x) : readablePrimitive(x))).filter(Boolean).join(", ");
  if (typeof value === "object")
    return itemFields(value)
      .slice(0, 4)
      .map(([k, t]) => `${k}: ${t}`)
      .join(" · ");
  return readablePrimitive(value);
}

/** A field that holds a link to open (inventoryHref, invoiceUrl, trackingLink …) with an address as its value. */
export function isLinkField(key, value) {
  return /(href|url|link)$/i.test(String(key)) && typeof value === "string" && /^(\/|https?:\/\/)/i.test(value.trim());
}

/** Its label without the plumbing word: "inventoryHref" -> "Inventory", "invoiceUrl" -> "Invoice". */
export function linkLabel(key) {
  const base = String(key).replace(/(href|url|link)$/i, "");
  return base ? humanizeKey(base) : "Link";
}
