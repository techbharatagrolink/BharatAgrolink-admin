import "server-only";
import { api, ApiError } from "@/lib/api";

/**
 * Behaviour Analytics (Phase 3) in the API, read-only:
 *   GET /admin/analytics/overview | funnel | products ?from&to
 *   GET /admin/analytics/customers?segment&sort
 *   GET /admin/analytics/retention
 * The API checks the admin's permission (menu link behaviour_analytics.php) on every call.
 * No mock fallback: a number is shown only when the API returned one.
 */

const notConnected = () => new ApiError("The admin API session is missing.", { status: 0 });
const asApiError = (error) => (error instanceof ApiError ? error : new ApiError("The admin API is not reachable.", { status: 0 }));

/** One GET: { data, error }; never throws, so a page can show what it has. */
export async function loadAnalytics(user, path, query) {
  if (!user?.token) return { data: null, error: notConnected() };
  try {
    const { data } = await api(`admin/analytics/${path}`, { token: user.token, query });
    return { data, error: null };
  } catch (error) {
    return { data: null, error: asApiError(error) };
  }
}
