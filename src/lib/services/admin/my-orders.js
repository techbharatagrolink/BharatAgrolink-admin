import "server-only";
import { api } from "@/lib/api";

/**
 * Whether the admin is an operations agent: { linked, receivesNewOrders, agents } or null when the API can't say.
 * as = the admin_login id a super admin is viewing My Orders as (ignored by the API for anyone else).
 */
export async function getMyOrdersInfo(user, as = "") {
  try {
    const { data } = await api("admin/lists/my-orders/me", { token: user.token, query: as ? { as } : {} });
    return data ?? null;
  } catch {
    return null;
  }
}

/** Ops people a super admin can view My Orders as: [{ id, name, active }] ([] for anyone else). */
export async function getMyOrdersPeople(user) {
  try {
    const { data } = await api("admin/lists/my-orders/people", { token: user.token });
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}
