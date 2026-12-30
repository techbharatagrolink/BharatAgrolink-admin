"use server";

import { revalidatePath } from "next/cache";
import { assertPermission } from "@/lib/auth/session";
import {
  applyVendorCredit, createRecurringNow, createRecurringProfile, postForeignInvoice, removeCreditApplication, savePurchase, updateRecurringProfile, voidPurchase,
} from "@/lib/services/admin/finance-purchases";

const BASE = "/admin/accounts/purchases";
const KINDS = ["vendor", "expense", "bill", "payment", "credit"];

/** Saves a vendor / expense / bill / payment made. The API posts (or re-posts) its ledger entry. */
export async function savePurchaseAction(kind, id, body) {
  if (!KINDS.includes(kind)) return { ok: false, message: "Invalid request." };
  const check = await assertPermission("finance.books", id ? "edit" : "add");
  if (!check.ok) return { ok: false, message: check.message };
  if (!body || typeof body !== "object") return { ok: false, message: "Invalid request." };
  const result = await savePurchase(kind, id || null, body, check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** Voids an expense / bill / payment: its ledger entry is reversed. Needs the delete permission. */
export async function voidPurchaseAction(kind, id, reason) {
  if (!["expense", "bill", "payment", "credit"].includes(kind)) return { ok: false, message: "Invalid request." };
  const check = await assertPermission("finance.books", "delete");
  if (!check.ok) return { ok: false, message: check.message };
  if (typeof reason !== "string" || reason.trim().length < 3) return { ok: false, message: "Give a reason." };
  const result = await voidPurchase(kind, id, reason.trim(), check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

async function guarded(action, run) {
  const check = await assertPermission("finance.books", action);
  if (!check.ok) return { ok: false, message: check.message };
  const result = await run(check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** A USD invoice from Drive: makes its expense with the rupees charged on the card. */
export async function postForeignInvoiceAction(id, amount) {
  if (!(Number(amount) > 0)) return { ok: false, message: "Enter the rupees charged." };
  return guarded("add", (user) => postForeignInvoice(id, Number(amount), user));
}

/** Sets a vendor credit against bills: allocations [{ billId, amount }]. */
export async function applyVendorCreditAction(id, bills) {
  if (!Array.isArray(bills) || !bills.length) return { ok: false, message: "Enter an amount against a bill." };
  return guarded("edit", (user) => applyVendorCredit(id, { bills: bills.map((b) => ({ billId: Number(b.billId), amount: Number(b.amount) || 0 })) }, user));
}

export async function removeCreditApplicationAction(id, applicationId) {
  return guarded("edit", (user) => removeCreditApplication(id, applicationId, user));
}

export async function createRecurringAction(body) {
  if (!body || typeof body !== "object") return { ok: false, message: "Invalid request." };
  return guarded("add", (user) => createRecurringProfile(body, user));
}

export async function updateRecurringAction(id, body) {
  if (!body || typeof body !== "object") return { ok: false, message: "Invalid request." };
  return guarded("edit", (user) => updateRecurringProfile(id, body, user));
}

export async function createRecurringNowAction(id) {
  return guarded("add", (user) => createRecurringNow(id, {}, user));
}
