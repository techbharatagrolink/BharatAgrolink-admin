"use server";

import { getCurrentAdmin } from "@/lib/auth/session";
import { getRazorpayPaymentHistory } from "@/lib/services/admin/razorpay-history";

/** Every Razorpay payment matching the Sales Dashboard filters, for export. Super admins only. */
export async function exportRazorpayPaymentsAction(filters = {}) {
  const user = await getCurrentAdmin();
  if (!user) return { ok: false, message: "Your session has expired. Please log in again." };
  if (!user.role?.superAdmin) return { ok: false, message: "Only a super admin can export the Razorpay payment history." };
  try {
    const data = await getRazorpayPaymentHistory(user, filters, { all: true });
    return { ok: true, rows: data?.rows ?? [], truncated: Boolean(data?.truncated) };
  } catch (err) {
    return { ok: false, message: err?.message || "The Razorpay payment history could not be loaded." };
  }
}
