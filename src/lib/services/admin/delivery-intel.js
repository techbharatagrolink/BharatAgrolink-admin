import "server-only";
import { api, ApiError } from "@/lib/api";

/** Delhivery hubs near an address, by road (API /admin/delivery-intel). */

/** The Mappls key for the map in the browser, or null when it is not set or the API can't be reached. */
export async function getMapKey(user) {
  try {
    const { data } = await api("admin/delivery-intel/map-key", { token: user.token });
    return data?.key ?? null;
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
}

/** The road between two places as [[lng, lat], ...], or null (the map then draws a straight line). */
export async function getRoutePath(input, user) {
  try {
    const { data } = await api("admin/delivery-intel/route", { token: user.token, method: "POST", body: input });
    return data?.path ?? null;
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
}

/** Where a customer is, by lead ID or mobile number. */
export async function findCustomer(search, user) {
  try {
    const { data } = await api("admin/delivery-intel/customer", { token: user.token, method: "POST", body: { search } });
    return { ok: true, data };
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, message: error.message };
    return { ok: false, message: "The customer could not be looked up. Please try again." };
  }
}

export async function assessLocation(input, user) {
  try {
    const { data } = await api("admin/delivery-intel/assess", { token: user.token, method: "POST", body: input });
    return { ok: true, data };
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, message: error.message };
    return { ok: false, message: "The delivery check could not be reached. Please try again." };
  }
}
