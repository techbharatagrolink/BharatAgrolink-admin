"use server";

import { getResource } from "@/lib/content/admin/resources";
import { assertExport, getCurrentAdmin } from "@/lib/auth/session";
import { exportResource, getResourceRecord, listResource, runResourceAction, saveResourceRecord } from "@/lib/services/admin/resources";
import { normalizeSearch, searchProblem, valueMatches } from "@/lib/smart-search";

const expired = { ok: false, message: "Your session has expired. Please log in again." };

function cleanKey(key) {
  return typeof key === "string" && getResource(key) ? key : null;
}

function cleanParams(params) {
  if (!params || typeof params !== "object") return {};
  const out = {};
  for (const [k, v] of Object.entries(params)) {
    if (typeof k === "string" && k.length <= 40 && (typeof v === "string" || typeof v === "number")) out[k] = String(v).slice(0, 120);
  }
  return out;
}

export async function resourceActionAction(key, actionId, ids, reason, value) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  const resourceKey = cleanKey(key);
  if (!resourceKey || typeof actionId !== "string") return { ok: false, message: "Invalid request." };
  const idList = Array.isArray(ids) ? ids.filter((id) => typeof id === "string" || typeof id === "number") : [];
  return runResourceAction(resourceKey, actionId, idList, user, typeof reason === "string" ? reason : "", typeof value === "string" ? value : "");
}

export async function resourceExportAction(key, params) {
  const auth = await assertExport();
  if (!auth.ok) return auth;
  const resourceKey = cleanKey(key);
  if (!resourceKey) return { ok: false, message: "Invalid request." };
  return exportResource(resourceKey, cleanParams(params), auth.user);
}

export async function resourceSaveAction(key, id, input, reason) {
  // A save must never throw: a thrown action replaces the whole page with the error
  // screen and the admin loses what they typed (e.g. a long blog post).
  try {
    const user = await getCurrentAdmin();
    if (!user) return expired;
    const resourceKey = cleanKey(key);
    if (!resourceKey || !input || typeof input !== "object") return { ok: false, message: "Invalid request." };
    const recordId = typeof id === "string" || typeof id === "number" ? id : null;
    return await saveResourceRecord(resourceKey, recordId, input, user, typeof reason === "string" ? reason : "");
  } catch (error) {
    console.error(`[resource save] ${key}: ${error?.message}`);
    // reached the admin, which failed (not a network problem: the browser shows its own message for that)
    return { ok: false, message: "The save failed on the server, nothing was saved. Your form is kept — please press Save again, and tell the tech team if it keeps failing." };
  }
}

/** One record for the detail modal (Universal Table, subtask 4). */
export async function resourceRecordAction(key, id) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  const resourceKey = cleanKey(key);
  if (!resourceKey || (typeof id !== "string" && typeof id !== "number")) return { ok: false, message: "Invalid request." };
  return getResourceRecord(resourceKey, id, user);
}

const SUGGEST_LIMIT = 8;

const plain = (v) => (v == null || typeof v === "object" ? "" : String(v).trim());

/**
 * Search suggestions for a list's search box: the first rows the API finds for `q` under the list's current
 * filters and date (`params`), each shown by the field that matched (name, mobile, ID…) plus what identifies
 * the row. Same smart rules as the list itself, so a suggestion always leads to a result.
 */
export async function resourceSuggestAction(key, q, params) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  const resourceKey = cleanKey(key);
  if (!resourceKey) return { ok: false, message: "Invalid request." };
  const text = normalizeSearch(q);
  const problem = searchProblem(text);
  if (!text || problem) return { ok: true, items: [], problem };
  const resource = getResource(resourceKey);
  const fields = resource.searchFields ?? [];
  const { q: _q, page: _p, pageSize: _s, ...rest } = cleanParams(params);
  let data;
  try {
    data = await listResource(resourceKey, { ...rest, q: text, pageSize: "10" }, user);
  } catch {
    return { ok: false, message: "Could not load suggestions." };
  }
  if (data?.unavailable) return { ok: false, message: data.unavailable };
  const seen = new Set();
  const items = [];
  for (const row of data?.rows ?? []) {
    const values = fields.map((f) => [f, plain(row[f])]).filter(([, v]) => v);
    const hit = values.find(([, v]) => valueMatches(v, text));
    // the row matched on a field the list does not show (e.g. an AWB on an order): suggest its main value
    const [field, value] = hit ?? values[0] ?? [];
    if (!value) continue;
    const id = plain(row.id);
    const detail = values
      .filter(([f, v]) => f !== field && v !== value)
      .slice(0, 2)
      .map(([, v]) => v)
      .join(" · ");
    // picking it searches the matched value (the whole name, mobile or ID); a row found through a field the
    // list does not show keeps the typed text
    const put = hit ? value : text;
    const dedupe = `${put.toLowerCase()}|${hit ? "" : id}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    items.push({ value: put, label: value, detail: detail || (id && id !== value ? `#${id}` : "") });
    if (items.length >= SUGGEST_LIMIT) break;
  }
  return { ok: true, items, total: data?.total ?? items.length };
}
