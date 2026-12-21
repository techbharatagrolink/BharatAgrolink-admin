"use server";

import { getCurrentAdmin } from "@/lib/auth/session";
import { getRazorpayPaymentHistory } from "@/lib/services/admin/razorpay-history";
import { formatDateTime, formatINR } from "@/lib/format";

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

/**
 * Smart-search suggestions for the Razorpay payment search box: the newest payments matching what is typed, read
 * through the same API as the list (it decides who may see them: super admins and the sales team).
 */
export async function suggestRazorpayPaymentsAction(q) {
  const user = await getCurrentAdmin();
  if (!user) return { ok: false, message: "Your session has expired. Please log in again." };
  const text = String(q ?? "").trim().slice(0, 100);
  if (text.length < 2) return { ok: true, items: [] };
  try {
    const data = await getRazorpayPaymentHistory(user, { q: text });
    const items = (data?.rows ?? []).slice(0, 8).map((r) => ({
      value: r.paymentId,
      label: `${r.paymentId} · ${formatINR(r.amount)}`,
      detail: [r.status, r.customer || r.customerPhone || r.contact, r.orderId || r.pendingOrderId, r.createdAt && formatDateTime(r.createdAt)].filter(Boolean).join(" · "),
    }));
    return { ok: true, items };
  } catch (err) {
    return { ok: false, message: err?.message || "Could not load suggestions." };
  }
}
