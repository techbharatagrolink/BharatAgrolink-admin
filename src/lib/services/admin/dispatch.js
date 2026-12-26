import "server-only";
import { api, apiForm, ApiError } from "@/lib/api";

/**
 * Seller leave, dispatch control, self-shipping, shipping reconciliation, penalties and accountability:
 * /admin/dispatch/* in the API, which checks the permission and the step order of every call again.
 */

const asApiError = (error) => (error instanceof ApiError ? error : new ApiError("The admin API is not reachable.", { status: 0 }));

/** One GET: { data, error }; never throws, so a page can show the parts that loaded. */
export async function loadDispatch(user, path, query) {
  if (!user?.token) return { data: null, error: new ApiError("The admin API session is missing.", { status: 0 }) };
  try {
    const { data } = await api(`admin/dispatch/${path}`, { token: user.token, query });
    return { data, error: null };
  } catch (error) {
    return { data: null, error: asApiError(error) };
  }
}

/** One write: { ok: true, data } or { ok: false, message }. */
export async function writeDispatch(user, path, { method = "POST", body, formData } = {}) {
  try {
    const { data } = formData ? await apiForm(`admin/dispatch/${path}`, { token: user.token, formData }) : await api(`admin/dispatch/${path}`, { token: user.token, method, body });
    return { ok: true, data };
  } catch (error) {
    const e = asApiError(error);
    const first = Array.isArray(e.details) ? e.details[0] : null;
    return { ok: false, message: (e.code === "VALIDATION_ERROR" && first?.message) || e.message };
  }
}
