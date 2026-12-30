"use server";

import { revalidatePath } from "next/cache";
import { assertPermission } from "@/lib/auth/session";
import {
  categorizeBankLine, createReconcile, removeAttachment, uploadAttachments, createTransfer, matchBankLine, runBanking, saveBankRule, uncategorizeBankLine, undoReconcile, unmatchBankLine, uploadStatement,
} from "@/lib/services/admin/finance-banking";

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

const lineId = (id) => (Number.isInteger(Number(id)) && Number(id) > 0 ? Number(id) : null);

/** Zoho "Match": pair a statement line with an entry already in the books. */
export async function matchBankLineAction(id, journalId) {
  const check = await assertPermission("finance.books", "edit");
  if (!check.ok) return { ok: false, message: check.message };
  if (!lineId(id) || !lineId(journalId)) return { ok: false, message: "Pick an entry to match." };
  const result = await matchBankLine(lineId(id), lineId(journalId), check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** Zoho "Categorize Manually". */
export async function categorizeBankLineAction(id, body) {
  const check = await assertPermission("finance.books", "edit");
  if (!check.ok) return { ok: false, message: check.message };
  if (!lineId(id) || !body || typeof body !== "object") return { ok: false, message: "Invalid request." };
  const result = await categorizeBankLine(lineId(id), body, check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** Zoho "Uncategorize": the line goes back to the matcher; what was made while categorising is voided. */
export async function uncategorizeBankLineAction(id) {
  const check = await assertPermission("finance.books", "edit");
  if (!check.ok) return { ok: false, message: check.message };
  if (!lineId(id)) return { ok: false, message: "Invalid request." };
  const result = await uncategorizeBankLine(lineId(id), check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

const ENTITIES = ["expense", "bank_line", "bill", "vendor_payment"];

/** Zoho "Attach Receipt": formData holds up to 5 "files". */
export async function attachFilesAction(entity, id, formData) {
  const check = await assertPermission("finance.books", "edit");
  if (!check.ok) return { ok: false, message: check.message };
  if (!ENTITIES.includes(entity) || !lineId(id) || !(formData instanceof FormData) || !formData.getAll("files").length) return { ok: false, message: "Choose a file." };
  const result = await uploadAttachments(entity, lineId(id), formData, check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

export async function removeAttachmentAction(id) {
  const check = await assertPermission("finance.books", "edit");
  if (!check.ok) return { ok: false, message: check.message };
  if (!lineId(id)) return { ok: false, message: "Invalid request." };
  const result = await removeAttachment(lineId(id), check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}
