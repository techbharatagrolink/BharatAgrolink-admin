import "server-only";
import { api } from "@/lib/api";

/*
 * Operations SLA board data (API ops-sla.js):
 *   GET /api/admin/operations/sla?from&to[&person]    team, or one ops person (Operations Dashboard)
 *   GET /api/admin/lists/my-orders/summary?from&to    the logged-in person's orders (My Orders)
 * Returns { data } or { error } so the page can show a notice instead of failing.
 */

async function load(path, user, { from, to, person, as }) {
  if (!user?.token) return { error: "Please log in again." };
  try {
    const { data } = await api(path, { token: user.token, query: { from, to, ...(person ? { person } : {}), ...(as ? { as } : {}) } });
    return { data };
  } catch (err) {
    return { error: err?.message || "The SLA dashboard could not be loaded." };
  }
}

export const getOpsSla = (user, range) => load("admin/operations/sla", user, range);
export const getMyOrdersSla = (user, range) => load("admin/lists/my-orders/summary", user, range);

/** The sub-orders behind one card: { kind: "stage"|"kpi", id, from, to, person? }. */
async function loadItems(path, user, { kind, id, from, to, person, as }) {
  if (!user?.token) return { error: "Please log in again." };
  try {
    const { data } = await api(path, { token: user.token, query: { kind, id, from, to, ...(person ? { person } : {}), ...(as ? { as } : {}) } });
    return { data };
  } catch (err) {
    return { error: err?.message || "These records could not be loaded." };
  }
}

export const getOpsSlaItems = (user, params) => loadItems("admin/operations/sla/items", user, params);
export const getMyOrdersSlaItems = (user, params) => loadItems("admin/lists/my-orders/summary/items", user, params);

/** Orders delivering on one day (Operations Dashboard): { day: 'Y-m-d', person? } -> { data } | { error }. */
export async function getOpsDeliveries(user, { day, person }) {
  if (!user?.token) return { error: "Please log in again." };
  try {
    const { data } = await api("admin/operations/deliveries", { token: user.token, query: { ...(day ? { day } : {}), ...(person ? { person } : {}) } });
    return { data };
  } catch (err) {
    return { error: err?.message || "The delivery list could not be loaded." };
  }
}
