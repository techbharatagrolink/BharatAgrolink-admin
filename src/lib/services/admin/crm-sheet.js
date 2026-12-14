import "server-only";
import { adminKey, swr } from "@/lib/server-cache";
import { api, apiForm, ApiError } from "@/lib/api";

async function read(user, path) {
  if (!user?.token) return null;
  try {
    const { data } = await api(path, { token: user.token });
    return data ?? null;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) return null;
    throw error;
  }
}

/** The signed-in agent's sales target bar: cached a minute (served at once while reloading), ~12 queries otherwise on every visit. */
export function mySalesTarget(user) {
  return swr(`target:${adminKey(user)}`, { ttlMs: 60_000, maxStaleMs: 10 * 60_000 }, () => read(user, "admin/crm/my-target"));
}

/** Lead sheet activity feed: which agent contacted which customer, status, last discussion (from/to "YYYY-MM-DD", agentId). */
export async function crmActivity(user, { from, to, agentId } = {}) {
  // Errors are passed on (not turned into null) so the panel can say why it is empty.
  const { data } = await api("admin/crm/activity", { token: user.token, query: { from, to, agentId } });
  return data ?? null;
}

/** Agent Activity report: which agent attended which lead (from/to "YYYY-MM-DD", agentId, q, page). */
export async function crmAgentActivity(user, { from, to, agentId, q, page } = {}) {
  const { data } = await api("admin/crm/agent-activity", { token: user.token, query: { from, to, agentId, q, page, pageSize: 50 } });
  return data ?? null;
}

/** One lead's summary and timeline for the lead sheet's right panel. */
export async function crmLeadTimeline(user, id) {
  const { data } = await api(`admin/crm/leads/${encodeURIComponent(id)}/timeline`, { token: user.token });
  return data ?? null;
}

/** "Add lead" autofill: the existing lead for a mobile, else name / crop / place from the account or last order. */
export async function leadLookup(user, mobile) {
  const { data } = await api("admin/crm/leads/lookup", { token: user.token, query: { mobile } });
  return data ?? null;
}

export function leadChat(id, user) {
  return read(user, `admin/crm/leads/${encodeURIComponent(id)}/chat`);
}

export function leadAttachments(id, user) {
  return read(user, `admin/crm/leads/${encodeURIComponent(id)}/attachments`);
}

export async function syncAisensy(user) {
  if (!user?.token) return { ok: false, message: "Your session has expired. Please log in again." };
  try {
    const { data } = await api("admin/crm/aisensy/sync", { token: user.token, method: "POST", body: {} });
    return { ok: true, ...(data || {}) };
  } catch (error) {
    return { ok: false, message: error instanceof ApiError ? error.message : "AiSensy sync failed." };
  }
}

export async function uploadLeadImage(id, formData, user) {
  if (!user?.token) return { ok: false, message: "Your session has expired. Please log in again." };
  try {
    const { data } = await apiForm(`admin/crm/leads/${encodeURIComponent(id)}/attachments`, { token: user.token, formData });
    return { ok: true, attachment: data, message: "Image uploaded." };
  } catch (error) {
    return { ok: false, message: error instanceof ApiError ? error.message : "Could not upload the image." };
  }
}

export async function deleteLeadImage(id, attachmentId, user) {
  if (!user?.token) return { ok: false, message: "Your session has expired. Please log in again." };
  try {
    await api(`admin/crm/leads/${encodeURIComponent(id)}/attachments/${encodeURIComponent(attachmentId)}`, { token: user.token, method: "DELETE" });
    return { ok: true, message: "Image removed." };
  } catch (error) {
    return { ok: false, message: error instanceof ApiError ? error.message : "Could not remove the image." };
  }
}
