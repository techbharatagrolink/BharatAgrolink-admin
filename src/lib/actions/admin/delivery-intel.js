"use server";

import { assertPermission } from "@/lib/auth/session";
import { assessLocation, findCustomer, getRoutePath } from "@/lib/services/admin/delivery-intel";

const invalid = (message) => ({ ok: false, message });

const pointOf = (p) => ({ lat: Number(p?.lat), lng: Number(p?.lng) });

export async function routePathAction(input) {
  const auth = await assertPermission("operations.deliveryIntel", "view");
  if (!auth.ok) return null;
  const from = pointOf(input?.from);
  const to = pointOf(input?.to);
  if (![from.lat, from.lng, to.lat, to.lng].every(Number.isFinite)) return null;
  return getRoutePath({ from, to }, auth.user);
}

export async function findCustomerAction(search) {
  const auth = await assertPermission("operations.deliveryIntel", "view");
  if (!auth.ok) return auth;
  const text = String(search ?? "").trim();
  if (text.length < 3 || text.length > 40) return invalid("Write the full lead ID or mobile number.");
  return findCustomer(text, auth.user);
}

export async function assessLocationAction(input) {
  const auth = await assertPermission("operations.deliveryIntel", "view");
  if (!auth.ok) return auth;
  const pin = String(input?.pin ?? "").trim();
  const address = input?.point ? "" : String(input?.address ?? "").trim();
  if (!pin && !input?.point && !address) return invalid("Enter a PIN code or a location.");
  if (pin && !/^[1-9]\d{5}$/.test(pin)) return invalid("PIN code must be 6 digits.");
  const body = { ...(pin && { pin }), ...(address && { address }), purpose: input?.purpose === "pickup" ? "pickup" : "delivery" };
  if (input?.point) {
    const lat = Number(input.point.lat);
    const lng = Number(input.point.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return invalid("The location is not valid.");
    Object.assign(body, { lat, lng });
  }
  return assessLocation(body, auth.user);
}
