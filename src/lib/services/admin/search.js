import "server-only";
import { api } from "@/lib/api";
import { normalizeSearch, searchProblem } from "@/lib/smart-search";

/**
 * Global search: GET /admin/search?q= on the backend. It searches orders, products, vendors, customers,
 * leads, B2B buyers, tickets, returns and payouts, only in modules the admin may view, with the same
 * smart rules as every list (a phone in any format, IDs, every word of a name). Max 6 hits a group.
 */
export async function globalSearch(rawQuery, user) {
  const q = normalizeSearch(Array.isArray(rawQuery) ? rawQuery[0] : rawQuery);
  const problem = q ? searchProblem(q) : null;
  if (!q || problem) return { q, groups: [], total: 0, problem };
  const { data } = await api("admin/search", { token: user?.token, query: { q } });
  return { q, groups: data?.groups ?? [], total: data?.total ?? 0, problem: data?.problem ?? null };
}
