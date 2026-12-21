"use server";

import { revalidatePath } from "next/cache";
import { getCurrentAdmin } from "@/lib/auth/session";
import {
  changeLineStatus,
  createManualCustomer,
  createManualOrder,
  failManualPayment,
  getOrderJourney,
  lookupManualLead,
  lookupManualPincode,
  lookupPayments,
  quoteManualOrder,
  searchManualCustomers,
  searchManualProducts,
  startManualPayment,
  updateLineBox,
  updateLineShipping,
  updateOrderAddress,
  updateOrderAwb,
  updateOrderPayment,
  checkOrderRefund,
} from "@/lib/services/admin/orders";

const expired = { ok: false, message: "Your session has expired. Please log in again." };

export async function changeLineStatusAction(orderId, lineId, status, reason) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (typeof orderId !== "string" || typeof status !== "string") return { ok: false, message: "Invalid request." };
  const result = await changeLineStatus({ orderId, lineId, status, reason: typeof reason === "string" ? reason : "" }, user);
  if (result.ok) revalidatePath(`/admin/orders/${orderId}`);
  return result;
}

function saved(orderId, result) {
  if (result.ok) revalidatePath(`/admin/orders/${orderId}`);
  return result;
}

export async function updateOrderAddressAction(orderId, input) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  return saved(orderId, await updateOrderAddress(orderId, input, user));
}

export async function checkOrderRefundAction(orderId) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (typeof orderId !== "string" || !orderId) return { ok: false, message: "Invalid request." };
  return saved(orderId, await checkOrderRefund(orderId, user));
}

export async function updateOrderPaymentAction(orderId, input) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  return saved(orderId, await updateOrderPayment(orderId, input, user));
}

export async function lookupPaymentsAction(paymentIds) {
  const user = await getCurrentAdmin();
  if (!user) return { payments: [], totalAmount: 0, count: 0 };
  return lookupPayments(paymentIds, user);
}

export async function updateOrderAwbAction(orderId, input) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  return saved(orderId, await updateOrderAwb(orderId, input, user));
}

export async function updateLineShippingAction(orderId, lineId, input) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  return saved(orderId, await updateLineShipping(orderId, lineId, input, user));
}

export async function updateLineBoxAction(orderId, lineId, input) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  return saved(orderId, await updateLineBox(orderId, lineId, {
    weight: Number(input.weight),
    length: Number(input.length),
    width: Number(input.width),
    height: Number(input.height),
  }, user));
}

function manualPayload(input) {
  return {
    customerId: input.customerId,
    paymentMode: String(input.paymentMode ?? ""),
    noPaymentDiscount: input.noPaymentDiscount === true,
    items: Array.isArray(input.items) ? input.items.map((i) => ({ productId: String(i?.productId ?? ""), ...(i?.sku ? { sku: String(i.sku) } : {}), qty: i?.qty })) : [],
    shipping: input.shipping && typeof input.shipping === "object" ? input.shipping : undefined,
    leadCode: String(input.leadCode ?? ""),
    couponCode: String(input.couponCode ?? ""),
    walletAmount: Number(input.walletAmount) || 0,
    advanceAmount: input.advanceAmount,
    advanceNote: String(input.advanceNote ?? ""),
    userUniqueId: String(input.userUniqueId ?? ""),
    phone: String(input.phone ?? ""),
    courier: input.courier,
    payment: input.payment,
  };
}

export async function searchManualCustomersAction(q) {
  const user = await getCurrentAdmin();
  if (!user) return [];
  return searchManualCustomers(String(q ?? ""), user);
}

export async function searchManualProductsAction(q) {
  const user = await getCurrentAdmin();
  if (!user) return [];
  return searchManualProducts(String(q ?? ""), user);
}

export async function lookupManualLeadAction(code) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  return lookupManualLead(String(code ?? ""), user);
}

export async function lookupManualPincodeAction(pin) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  return lookupManualPincode(String(pin ?? ""), user);
}

export async function quoteManualOrderAction(input) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (!input || typeof input !== "object") return { ok: false, message: "Invalid request." };
  return quoteManualOrder(manualPayload(input), user);
}

export async function startManualPaymentAction(input) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (!input || typeof input !== "object") return { ok: false, message: "Invalid request." };
  return startManualPayment(manualPayload(input), user);
}

export async function failManualPaymentAction(input) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (!input?.pendingOrderId) return { ok: false, message: "Invalid request." };
  return failManualPayment({ pendingOrderId: String(input.pendingOrderId), reason: input.reason || "" }, user);
}

export async function createManualCustomerAction(input) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (!input || typeof input !== "object") return { ok: false, message: "Invalid request." };
  return createManualCustomer(input, user);
}

export async function createManualOrderAction(input) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (!input || typeof input !== "object") return { ok: false, message: "Invalid request." };
  const pendingOrderId = input.pendingOrderId ? String(input.pendingOrderId) : undefined;
  return createManualOrder(manualPayload(input), user, null, { pendingOrderId });
}

/** The order journey shown in the Manage Orders / My Orders pop-up (read-only). */
export async function orderJourneyAction(orderId) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (typeof orderId !== "string" || !orderId || orderId.length > 64) return { ok: false, message: "Invalid order." };
  try {
    const items = await getOrderJourney(orderId, user);
    if (!items) return { ok: false, message: "Order not found." };
    return { ok: true, items };
  } catch (error) {
    return { ok: false, message: error?.status === 403 ? "You cannot see this order's activity." : "Could not load the order activity." };
  }
}
