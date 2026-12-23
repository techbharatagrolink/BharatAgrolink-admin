import "server-only";
import { api } from "@/lib/api";

/*
 * Razorpay payment history (Sales Dashboard). Super admins only: the API refuses everyone else
 * (GET admin/sales/razorpay-payments), and the page does not ask for it unless the user is one.
 */

export const RAZORPAY_STATUSES = [
  { value: "captured", label: "Captured" },
  { value: "authorized", label: "Authorized" },
  { value: "created", label: "Created" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
];

export const RAZORPAY_METHODS = [
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "netbanking", label: "Netbanking" },
  { value: "wallet", label: "Wallet" },
  { value: "emi", label: "EMI" },
  { value: "cardless_emi", label: "Cardless EMI" },
  { value: "paylater", label: "Pay later" },
  { value: "bank_transfer", label: "Bank transfer" },
];

const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** The filters the page passes on, cleaned. */
export function razorpayFilters(input = {}) {
  const one = (v) => String((Array.isArray(v) ? v[0] : v) ?? "").trim();
  const status = one(input.status);
  const method = one(input.method);
  const page = Number(one(input.page));
  return {
    from: YMD.test(one(input.from)) ? one(input.from) : "",
    to: YMD.test(one(input.to)) ? one(input.to) : "",
    status: RAZORPAY_STATUSES.some((s) => s.value === status) ? status : "",
    method: RAZORPAY_METHODS.some((m) => m.value === method) ? method : "",
    q: one(input.q).slice(0, 100),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

/** { range, summary, rows, meta, truncated, fetchedAt } — all: every matching row (export). */
export async function getRazorpayPaymentHistory(user, filters = {}, { all = false } = {}) {
  const f = razorpayFilters(filters);
  const { data } = await api("admin/sales/razorpay-payments", {
    token: user?.token,
    query: { ...f, page: all ? undefined : f.page, pageSize: all ? undefined : 50, all: all ? 1 : undefined },
  });
  return data;
}
