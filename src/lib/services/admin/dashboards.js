import "server-only";
import { api } from "@/lib/api";

/**
 * Dashboard aggregates. Live APIs:
 *   GET /api/v1/admin/panel-dashboards/orders?range=
 *   GET /api/v1/admin/panel-dashboards/products
 *   GET /api/v1/admin/panel-dashboards/logistics?range=
 *   GET /api/v1/admin/panel-dashboards/finance?range=
 *   GET /api/v1/admin/panel-dashboards/sellers
 */

export const RANGES = [
  { value: "7d", label: "Last 7 days", days: 7 },
  { value: "30d", label: "Last 30 days", days: 30 },
  { value: "90d", label: "Last 90 days", days: 90 },
];

function one(value) {
  return Array.isArray(value) ? value[0] : value;
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The dashboards' range query: a preset value ("7d"), or the page's search params { range, from, to }. A valid
 * from / to (the global date in the top bar) is sent as a custom range; the API prefers it over the preset.
 */
export function rangeQuery(range) {
  const input = range && typeof range === "object" && !Array.isArray(range) ? range : { range };
  const value = one(input.range);
  const from = String(one(input.from) ?? "");
  const to = String(one(input.to) ?? "");
  const custom = YMD.test(from) && YMD.test(to) && from <= to ? { from, to } : {};
  return { range: RANGES.some((item) => item.value === value) ? value : "30d", ...custom };
}

export async function getOrdersDashboard(range, user) {
  const { data } = await api("admin/panel-dashboards/orders", { token: user.token, query: rangeQuery(range) });
  return data;
}

export async function getProductsDashboard(user) {
  const { data } = await api("admin/panel-dashboards/products", { token: user.token });
  return data;
}

export async function getLogisticsDashboard(range, user) {
  const { data } = await api("admin/panel-dashboards/logistics", { token: user.token, query: rangeQuery(range) });
  return data;
}

export async function getFinanceDashboard(range, user) {
  const { data } = await api("admin/panel-dashboards/finance", { token: user.token, query: rangeQuery(range) });
  return data;
}

export async function getVendorDashboard(user) {
  const { data } = await api("admin/panel-dashboards/sellers", { token: user.token });
  return data;
}
