"use server";

import { revalidatePath } from "next/cache";
import { assertPermission, getCurrentAdmin } from "@/lib/auth/session";
import {
  addItemUnit, createManualJournal, deleteItem, editJournal, reconcileGstr2b, getInvalidHsnSac, importItems, reverseJournal, runOrderRule, saveAccount, saveItem, searchHsnSac,
  setAutoPostOrders, setItemActive, setLockDate, setSettlementMode, updateItemHsn,
} from "@/lib/services/admin/finance-books";

const expired = { ok: false, message: "Your session has expired. Please log in again." };
const BASE = "/admin/accounts";

/** Reverses a posted entry (mirror entry dated `date`, default today). Super Admin only. */
export async function reverseJournalAction(id, date, reason) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (typeof reason !== "string" || reason.trim().length < 3) return { ok: false, message: "Give a reason." };
  const result = await reverseJournal(id, { date: typeof date === "string" ? date : "", reason }, user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** Edits a posted entry by hand (reverse + corrected entry). Super Admin only. */
export async function editJournalAction(id, values) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (typeof values?.reason !== "string" || values.reason.trim().length < 3) return { ok: false, message: "Give a reason for the change." };
  const result = await editJournal(id, values, user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** Posts a manual journal. Super Admin only. */
export async function createManualJournalAction(values) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (!values || typeof values !== "object") return { ok: false, message: "Invalid request." };
  const result = await createManualJournal(values, user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** GSTR-2B reconciliation: formData = { file, month }. Read-only. */
export async function reconcileGstr2bAction(formData) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (!(formData instanceof FormData) || !formData.get("file")) return { ok: false, message: "Choose the GSTR-2B JSON file." };
  return reconcileGstr2b(formData, user);
}

/** Sets ('YYYY-MM-DD') or clears ('') the lock date. Super Admin only. */
export async function setLockDateAction(lockDate, reason) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (typeof reason !== "string" || reason.trim().length < 3) return { ok: false, message: "Give a reason." };
  const result = await setLockDate(typeof lockDate === "string" ? lockDate : "", reason, user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** Direct / escrow settlement, escrow start date and the Refund Credits alert level. Super Admin only. */
export async function setSettlementModeAction(values, reason) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (typeof reason !== "string" || reason.trim().length < 3) return { ok: false, message: "Give a reason." };
  const result = await setSettlementMode(values, user, reason);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** Creates (id empty) or edits a Chart of Accounts row. Super Admin only. */
export async function saveAccountAction(id, values) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (!values || typeof values !== "object") return { ok: false, message: "Invalid request." };
  const result = await saveAccount(typeof id === "number" || typeof id === "string" ? id : null, values, user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** Turns automatic entries from delivered orders on or off. Super Admin only. */
export async function setAutoPostOrdersAction(on, reason) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (typeof reason !== "string" || reason.trim().length < 3) return { ok: false, message: "Give a reason." };
  const result = await setAutoPostOrders(on === true, reason, user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** Runs the delivered-orders rule now (it also runs every 30 minutes). Super Admin only. */
export async function runOrderRuleAction() {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  const result = await runOrderRule(user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** Creates (id empty) or edits an item. Needs the Accounts add / edit permission. */
export async function saveItemAction(id, values) {
  const check = await assertPermission("finance.books", id ? "edit" : "add");
  if (!check.ok) return { ok: false, message: check.message };
  if (!values || typeof values !== "object") return { ok: false, message: "Invalid request." };
  const result = await saveItem(typeof id === "number" || typeof id === "string" ? id : null, values, check.user);
  if (result.ok) revalidatePath(`${BASE}/items`, "layout");
  return result;
}

/** Marks an item active / inactive. Needs the Accounts edit permission. */
export async function setItemActiveAction(id, isActive) {
  const check = await assertPermission("finance.books", "edit");
  if (!check.ok) return { ok: false, message: check.message };
  const result = await setItemActive(id, isActive === true, check.user);
  if (result.ok) revalidatePath(`${BASE}/items`, "layout");
  return result;
}

/** Deletes an item (not the ones the automatic entries use). Needs the Accounts delete permission. */
export async function deleteItemAction(id) {
  const check = await assertPermission("finance.books", "delete");
  if (!check.ok) return { ok: false, message: check.message };
  const result = await deleteItem(id, check.user);
  if (result.ok) revalidatePath(`${BASE}/items`, "layout");
  return result;
}

/** HSN (goods) / SAC (services) lookup for the item form's "Find HSN / SAC" popup. */
export async function searchHsnSacAction(type, q) {
  const check = await assertPermission("finance.books", "view");
  if (!check.ok) return { ok: false, message: check.message };
  if (typeof q !== "string" || q.trim().length < 2) return { ok: true, data: [] };
  return searchHsnSac(type, q, check.user);
}

/** "Configure Units": adds a usage unit. Needs the Accounts add permission. */
export async function addItemUnitAction(code, name) {
  const check = await assertPermission("finance.books", "add");
  if (!check.ok) return { ok: false, message: check.message };
  return addItemUnit(code, name, check.user);
}

/** Imports items from parsed CSV rows (max 500). Needs the Accounts add permission. */
export async function importItemsAction(rows) {
  const check = await assertPermission("finance.books", "add");
  if (!check.ok) return { ok: false, message: check.message };
  if (!Array.isArray(rows) || !rows.length || rows.length > 500) return { ok: false, message: "Upload between 1 and 500 rows." };
  const result = await importItems(rows, check.user);
  if (result.ok) revalidatePath(`${BASE}/items`, "layout");
  return result;
}

/** Saves the corrected HSN / SAC codes from "Validate HSN/SAC" ({ id, hsnSac } pairs). Needs the Accounts edit permission. */
export async function fixHsnSacAction(fixes) {
  const check = await assertPermission("finance.books", "edit");
  if (!check.ok) return { ok: false, message: check.message };
  if (!Array.isArray(fixes)) return { ok: false, message: "Invalid request." };
  const errors = [];
  for (const f of fixes) {
    const r = await updateItemHsn(f?.id, f?.hsnSac, check.user);
    if (!r.ok) errors.push(`${f?.name ?? f?.id}: ${r.message}`);
  }
  revalidatePath(`${BASE}/items`, "layout");
  const left = await getInvalidHsnSac(check.user);
  return errors.length ? { ok: false, message: errors.join(" · "), data: left.data } : { ok: true, data: left.data };
}
