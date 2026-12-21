"use server";

import { revalidatePath } from "next/cache";
import { assertPermission } from "@/lib/auth/session";
import { runBanking, saveBankRule, uploadStatement } from "@/lib/services/admin/finance-banking";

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
