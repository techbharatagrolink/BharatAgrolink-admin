"use server";

import { getResource } from "@/lib/content/admin/resources";
import { assertExport, getCurrentAdmin } from "@/lib/auth/session";
import { exportResource, getResourceRecord, runResourceAction, saveResourceRecord } from "@/lib/services/admin/resources";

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
    return { ok: false, message: "Could not reach the server, nothing was saved. Your form is kept — please press Save again." };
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
