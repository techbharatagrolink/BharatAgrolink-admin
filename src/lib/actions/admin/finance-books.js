"use server";

import { revalidatePath } from "next/cache";
import { getCurrentAdmin } from "@/lib/auth/session";
import { reverseJournal, saveAccount, setLockDate } from "@/lib/services/admin/finance-books";

const expired = { ok: false, message: "Your session has expired. Please log in again." };
const BASE = "/admin/finance/books";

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
