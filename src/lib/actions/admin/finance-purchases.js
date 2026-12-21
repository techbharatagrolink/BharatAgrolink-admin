"use server";

import { revalidatePath } from "next/cache";
import { assertPermission } from "@/lib/auth/session";
import { savePurchase, voidPurchase } from "@/lib/services/admin/finance-purchases";

const BASE = "/admin/accounts/purchases";
const KINDS = ["vendor", "expense", "bill", "payment"];

/** Saves a vendor / expense / bill / payment made. The API posts (or re-posts) its ledger entry. */
export async function savePurchaseAction(kind, id, body) {
  if (!KINDS.includes(kind)) return { ok: false, message: "Invalid request." };
  if (kind === "payment" && id) return { ok: false, message: "A payment cannot be changed; void it and record it again." };
  const check = await assertPermission("finance.books", id ? "edit" : "add");
  if (!check.ok) return { ok: false, message: check.message };
  if (!body || typeof body !== "object") return { ok: false, message: "Invalid request." };
  const result = await savePurchase(kind, id || null, body, check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** Voids an expense / bill / payment: its ledger entry is reversed. Needs the delete permission. */
export async function voidPurchaseAction(kind, id, reason) {
  if (!["expense", "bill", "payment"].includes(kind)) return { ok: false, message: "Invalid request." };
  const check = await assertPermission("finance.books", "delete");
  if (!check.ok) return { ok: false, message: check.message };
  if (typeof reason !== "string" || reason.trim().length < 3) return { ok: false, message: "Give a reason." };
  const result = await voidPurchase(kind, id, reason.trim(), check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}
