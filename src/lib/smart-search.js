/*
 * Search rules shared by every search box of the admin panel (list search, top-bar search, suggestions).
 * The API applies the same rules (src/utils/smart-search.js in the backend) so what the box promises is what is found.
 *
 *   phone   digits with spaces / dashes / brackets / +91 / leading 0 -> the last 10 digits ("+91 98765-43210")
 *   id      an order id, AWB, SKU, lead code: letters and digits without spaces ("BA12345", "LD5625")
 *   email   has an @
 *   text    words: every word must match (any field), so "ramesh indore" finds Ramesh from Indore
 */

export const MIN_SEARCH = 2;
export const MAX_SEARCH = 80;

/** Collapse spaces, drop characters that only break a search, cap the length. */
export function normalizeSearch(raw) {
  return String(raw ?? "")
    .replace(/[\u0000-\u001f<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_SEARCH);
}

/**
 * The mobile digits in "+91 98765 43210", "098765-43210", "(987) 654 3210", "98765", or null. Longer plain digit
 * runs (AWB numbers, long order ids) are not phones: they are searched as ids.
 */
export function phoneDigits(text) {
  const t = String(text ?? "").trim();
  if (!/^[+\d][\d\s\-().]*$/.test(t)) return null;
  let d = t.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d.length && d.length <= 10 ? d : null;
}

/** What the text looks like: { kind: 'phone' | 'id' | 'email' | 'text', value, words }. */
export function classifySearch(raw) {
  const value = normalizeSearch(raw);
  const digits = phoneDigits(value);
  if (digits) return { kind: "phone", value: digits, words: [digits] };
  if (value.includes("@")) return { kind: "email", value: value.toLowerCase(), words: [value.toLowerCase()] };
  if (/^[A-Za-z]{0,6}[-_/#]?\d[\w\-/#]*$/.test(value) && /\d/.test(value)) return { kind: "id", value: value.replace(/^#/, ""), words: [value.replace(/^#/, "")] };
  return { kind: "text", value, words: value.split(" ").filter(Boolean).slice(0, 5) };
}

/**
 * A short message when the text cannot find anything useful, else null. Shown under the box; a search with a
 * problem is not sent.
 */
export function searchProblem(raw) {
  const value = normalizeSearch(raw);
  if (!value) return null;
  if (value.length < MIN_SEARCH) return `Type at least ${MIN_SEARCH} characters.`;
  if (!/[\p{L}\p{N}]/u.test(value)) return "Use letters or numbers to search.";
  if (value.includes("@") && /@.*@/.test(value)) return "An email address has one @.";
  return null;
}

/** A hint about how the text will be read (not an error), e.g. "Searching mobile numbers ending … 43210". */
export function searchHint(raw) {
  const info = classifySearch(raw);
  if (!info.value || searchProblem(raw)) return null;
  if (info.kind === "phone") {
    if (info.value.length === 10) return /^[6-9]/.test(info.value) ? `Mobile number ${info.value}` : `${info.value} (not a mobile number: those start with 6–9)`;
    return `Numbers containing ${info.value}`;
  }
  if (info.kind === "id") return `ID ${info.value}`;
  if (info.kind === "text" && info.words.length > 1) return `Matching all words: ${info.words.join(" + ")}`;
  return null;
}

/** Whether a row value matches the search (for suggestions: which field to show). */
export function valueMatches(value, raw) {
  if (value == null || value === "") return false;
  const info = classifySearch(raw);
  const text = String(value).toLowerCase();
  if (info.kind === "phone") return text.replace(/\D/g, "").includes(info.value);
  return info.words.every((w) => text.includes(w.toLowerCase()));
}

/**
 * The text to send for a search: spaces collapsed, and a phone in any format ("+91 98765-43210", "098765 43210")
 * as its digits, so pages whose API compares plain text still find the number.
 */
export function searchValue(raw) {
  const value = normalizeSearch(raw);
  const digits = phoneDigits(value);
  return digits && digits.length >= 4 ? digits : value;
}

/**
 * Lists filtered in the browser: does a row match the search? `values` are the row's searchable fields. Same rules
 * as the server: a phone matches on digits (any format), an ID ignores dashes / spaces, and every word must be
 * found in some field ("ramesh indore").
 */
export function smartMatch(values, raw) {
  const value = normalizeSearch(raw);
  if (!value) return true;
  const fields = (Array.isArray(values) ? values : [values]).filter((v) => v != null && v !== "").map((v) => String(v).toLowerCase());
  if (!fields.length) return false;
  const info = classifySearch(value);
  if (info.kind === "phone") return fields.some((f) => f.replace(/\D/g, "").includes(info.value));
  const squash = (s) => s.replace(/[\s\-_/#.]+/g, "");
  if (info.kind === "id") return fields.some((f) => squash(f).includes(squash(info.value.toLowerCase())));
  const all = fields.join(" ");
  const squashed = fields.map(squash).join(" ");
  return value
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .every((w) => all.includes(w) || (w.length >= 3 && squashed.includes(squash(w))));
}
