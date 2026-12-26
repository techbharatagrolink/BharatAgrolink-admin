import { clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// The typography tokens (text-page-title, text-section, … see globals.css) are font sizes. Registered
// here so tailwind-merge doesn't mistake them for text colours and drop either the size or the colour.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["page-title", "section", "subheading", "body", "small", "table", "label", "micro", "button", "field"] }],
    },
  },
});

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function toArray(value) {
  if (value == null || value === "") return [];
  return Array.isArray(value) ? value : [value];
}

export function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const SLUG_STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "in", "on", "at", "to",
  "for", "of", "with", "by", "from", "as", "into", "that", "this", "it", "its",
]);

/**
 * Smart SEO-friendly slug generator:
 * - Normalizes diacritics, strips apostrophes ("Farmer's" -> "farmers")
 * - Expands common symbols (& -> and, % -> percent, + -> plus, ₹ -> rs)
 * - Drops filler stop-words on longer titles (> 4 words)
 * - Truncates cleanly at whole-word boundaries (default max 75 chars)
 */
export function smartSlugify(value, maxLength = 75) {
  const clean = String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’ʻ`]/g, "")
    .replace(/&/g, " and ")
    .replace(/%/g, " percent ")
    .replace(/\+/g, " plus ")
    .replace(/₹/g, " rs ")
    .toLowerCase();

  const rawWords = clean.split(/[^a-z0-9]+/).filter(Boolean);
  if (!rawWords.length) return "";

  const words = rawWords.length > 4
    ? rawWords.filter((w, i) => i === 0 || !SLUG_STOP_WORDS.has(w))
    : rawWords;
  const finalWords = words.length ? words : rawWords;

  const cap = Math.max(12, Math.min(Number(maxLength) || 75, 75));
  let out = "";
  for (const w of finalWords) {
    const next = out ? `${out}-${w}` : w;
    if (next.length > cap) break;
    out = next;
  }
  return out || finalWords[0].slice(0, cap);
}

