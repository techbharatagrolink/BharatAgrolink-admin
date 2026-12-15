"use server";

import { revalidatePath } from "next/cache";
import { assertPermission, getCurrentAdmin } from "@/lib/auth/session";
import { reverseJournal, runOrderRule, saveAccount, saveItem, setAutoPostOrders, setItemActive, setLockDate } from "@/lib/services/admin/finance-books";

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

/** Sets ('YYYY-MM-DD') or clears ('') the lock date. Super Admin only. */
export async function setLockDateAction(lockDate, reason) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (typeof reason !== "string" || reason.trim().length < 3) return { ok: false, message: "Give a reason." };
  const result = await setLockDate(typeof lockDate === "string" ? lockDate : "", reason, user);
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
