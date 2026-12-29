import "server-only";
import { api } from "@/lib/api";

/*
 * CRM Lead Sheet sales targets (API: src/modules/admin/sales-targets). Errors are passed on, never turned into
 * empty figures: the cards must show "could not load", not ₹0 (spec §5). Who may see which agent is decided by
 * the API (agents: own figures only).
 */

/**
 * KPI cards for one agent (agentId empty = the signed-in user, or the first agent for managers). The lead sheet's
 * filters: agentName ("Assigned to", managers only) picks the agent, from / to set the Order activity range.
 */
export async function salesTargetSummary(user, { agentId, agentName, from, to } = {}) {
  const { data } = await api("admin/crm/sales-targets/summary", {
    token: user.token,
    query: { agentId: agentId || undefined, agentName: agentName || undefined, from: from || undefined, to: to || undefined },
  });
  return data;
}

/** Card pop-ups: type orders | daily | adjustments | delivered; scope month | today; month "YYYY-MM"; date "YYYY-MM-DD". */
export async function salesTargetDetails(user, { agentId, type, scope, month, date } = {}) {
  const { data } = await api("admin/crm/sales-targets/details", { token: user.token, query: { agentId: agentId || undefined, type, scope, month, date: date || undefined } });
  return data;
}

/** Role defaults and the working calendar (managers / admins). */
export async function salesTargetConfig(user) {
  const { data } = await api("admin/crm/sales-targets/config", { token: user.token });
  return data;
}

export async function saveAgentTarget(user, { agentId, month, baseDailyTarget, reason }) {
  const { data } = await api(`admin/crm/sales-targets/agents/${encodeURIComponent(agentId)}/${encodeURIComponent(month)}`, {
    token: user.token,
    method: "PUT",
    body: { baseDailyTarget, reason },
  });
  return data;
}

export async function saveRoleTarget(user, { roleKey, fromMonth, baseDailyTarget, reason }) {
  const { data } = await api(`admin/crm/sales-targets/roles/${encodeURIComponent(roleKey)}`, {
    token: user.token,
    method: "PUT",
    body: { baseDailyTarget, fromMonth, reason },
  });
  return data;
}

export async function addCalendarDay(user, { date, agentId, kind, note, reason }) {
  const { data } = await api("admin/crm/sales-targets/calendar", {
    token: user.token,
    method: "POST",
    body: { date, agentId: agentId || undefined, kind, note: note || undefined, reason },
  });
  return data;
}

export async function removeCalendarDay(user, { id, reason }) {
  const { data } = await api(`admin/crm/sales-targets/calendar/${encodeURIComponent(id)}/remove`, { token: user.token, method: "POST", body: { reason } });
  return data;
}
