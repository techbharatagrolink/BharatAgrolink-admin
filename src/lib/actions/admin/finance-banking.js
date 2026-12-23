"use server";

import { revalidatePath } from "next/cache";
import { assertPermission } from "@/lib/auth/session";
import { createReconcile, createTransfer, runBanking, saveBankRule, undoReconcile, unmatchBankLine, uploadStatement } from "@/lib/services/admin/finance-banking";

const BASE = "/admin/accounts/banking";

/** Uploads a bank statement (file + accountCode); the API stores new lines and matches them at once. */
export async function uploadStatementAction(formData) {
  const check = await assertPermission("finance.books", "add");
  if (!check.ok) return { ok: false, message: check.message };
  if (!(formData instanceof FormData) || !formData.get("file")) return { ok: false, message: "Choose the statement file." };
  const result = await uploadStatement(formData, check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** Runs the money rules and the bank matcher now. */
export async function runBankingAction() {
  const check = await assertPermission("finance.books", "edit");
  if (!check.ok) return { ok: false, message: check.message };
  const result = await runBanking(check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** Adds or changes a bank rule; matching runs again with it. */
export async function saveBankRuleAction(id, body) {
  const check = await assertPermission("finance.books", id ? "edit" : "add");
  if (!check.ok) return { ok: false, message: check.message };
  if (!body || typeof body !== "object") return { ok: false, message: "Invalid request." };
  const result = await saveBankRule(id || null, body, check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** Zoho "Unmatch": the statement line lets go of its entry and is explained again. */
export async function unmatchBankLineAction(id) {
  const check = await assertPermission("finance.books", "edit");
  if (!check.ok) return { ok: false, message: check.message };
  if (!(Number(id) > 0)) return { ok: false, message: "Invalid line." };
  const result = await unmatchBankLine(Number(id), check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** Marks a period reconciled (statement closing balance = books). */
export async function reconcileAction(body) {
  const check = await assertPermission("finance.books", "edit");
  if (!check.ok) return { ok: false, message: check.message };
  if (!body || typeof body !== "object") return { ok: false, message: "Invalid request." };
  const result = await createReconcile(body, check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

export async function undoReconcileAction(id) {
  const check = await assertPermission("finance.books", "edit");
  if (!check.ok) return { ok: false, message: check.message };
  const result = await undoReconcile(Number(id), check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** Transfer between bank / cash / wallet accounts (one entry; the matcher pairs it with the statement line). */
export async function transferAction(body) {
  const check = await assertPermission("finance.books", "add");
  if (!check.ok) return { ok: false, message: check.message };
  if (!body || typeof body !== "object") return { ok: false, message: "Invalid request." };
  const result = await createTransfer(body, check.user);
  if (result.ok) revalidatePath("/admin/accounts", "layout");
  return result;
}
