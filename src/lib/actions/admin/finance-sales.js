"use server";

import { revalidatePath } from "next/cache";
import { assertPermission } from "@/lib/auth/session";
import {
  addComment, createReceipt, createSalesDoc, refundReceipt, runSales, saveCustomer, sendSalesDoc, updateReceipt, updateSalesDoc, voidSales,
} from "@/lib/services/admin/finance-sales";

const BASE = "/admin/accounts/sales";

const done = (result) => {
  if (result.ok) {
    revalidatePath(BASE, "layout");
    revalidatePath("/admin/accounts/banking", "layout");
  }
  return result;
};

/** New offline ad invoice or credit note; its ledger entry posts at once. */
export async function createSalesDocAction(body) {
  const check = await assertPermission("finance.books", "add");
  if (!check.ok) return { ok: false, message: check.message };
  if (!body || typeof body !== "object") return { ok: false, message: "Invalid request." };
  return done(await createSalesDoc(body, check.user));
}

/** Records money received against an offline / ad invoice; posts Dr bank / Cr Sundry Debtors. */
export async function createReceiptAction(body) {
  const check = await assertPermission("finance.books", "add");
  if (!check.ok) return { ok: false, message: check.message };
  if (!body || typeof body !== "object") return { ok: false, message: "Invalid request." };
  return done(await createReceipt(body, check.user));
}

/** Voids an offline invoice or receipt (reverses its entry). */
export async function voidSalesAction(kind, id) {
  const check = await assertPermission("finance.books", "delete");
  if (!check.ok) return { ok: false, message: check.message };
  if (!["doc", "receipt"].includes(kind) || !(Number(id) > 0)) return { ok: false, message: "Invalid request." };
  return done(await voidSales(kind, Number(id), check.user));
}

/** Refreshes the sales documents from payouts and ads now. */
export async function runSalesAction() {
  const check = await assertPermission("finance.books", "edit");
  if (!check.ok) return { ok: false, message: check.message };
  return done(await runSales(check.user));
}

const KINDS = ["sales_doc", "sales_receipt", "customer"];
const okBody = (b) => b && typeof b === "object";

export async function saveCustomerAction(id, body) {
  const check = await assertPermission("finance.books", id ? "edit" : "add");
  if (!check.ok) return { ok: false, message: check.message };
  if (!okBody(body)) return { ok: false, message: "Invalid request." };
  return done(await saveCustomer(id ? Number(id) : null, body, check.user));
}

export async function updateSalesDocAction(id, body) {
  const check = await assertPermission("finance.books", "edit");
  if (!check.ok) return { ok: false, message: check.message };
  if (!(Number(id) > 0) || !okBody(body)) return { ok: false, message: "Invalid request." };
  return done(await updateSalesDoc(Number(id), body, check.user));
}

export async function updateReceiptAction(id, body) {
  const check = await assertPermission("finance.books", "edit");
  if (!check.ok) return { ok: false, message: check.message };
  if (!(Number(id) > 0) || !okBody(body)) return { ok: false, message: "Invalid request." };
  return done(await updateReceipt(Number(id), body, check.user));
}

export async function refundReceiptAction(id, body) {
  const check = await assertPermission("finance.books", "add");
  if (!check.ok) return { ok: false, message: check.message };
  if (!(Number(id) > 0) || !okBody(body)) return { ok: false, message: "Invalid request." };
  return done(await refundReceipt(Number(id), body, check.user));
}

export async function addCommentAction(kind, id, body) {
  const check = await assertPermission("finance.books", "view");
  if (!check.ok) return { ok: false, message: check.message };
  if (!KINDS.includes(kind) || !(Number(id) > 0) || !String(body ?? "").trim()) return { ok: false, message: "Write a comment." };
  return done(await addComment(kind, Number(id), String(body).trim(), check.user));
}

export async function sendSalesDocAction(kind, id, body) {
  const check = await assertPermission("finance.books", "edit");
  if (!check.ok) return { ok: false, message: check.message };
  if (!KINDS.includes(kind) || !(Number(id) > 0) || !okBody(body)) return { ok: false, message: "Invalid request." };
  return done(await sendSalesDoc(kind, Number(id), body, check.user));
}
