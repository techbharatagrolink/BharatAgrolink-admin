"use server";

import { getCurrentAdmin } from "@/lib/auth/session";
import {
  addCalendarDay,
  removeCalendarDay,
  saveAgentTarget,
  saveRoleTarget,
  salesTargetConfig,
  salesTargetDetails,
  salesTargetSummary,
} from "@/lib/services/admin/sales-targets";

/*
 * CRM Lead Sheet sales target panel. Every call goes through the API, which checks who may see or change which
 * agent (an agent asking for someone else gets 403). Results are { ok, data } or { ok: false, message }.
 */

const expired = { ok: false, status: 401, message: "Your session has expired. Please log in again." };
const ID = /^[\w-]{1,100}$/;
const MONTH = /^\d{4}-\d{2}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function failure(error, what) {
  const status = error?.status;
  if (status === 401) return expired;
  if (status === 403) return { ok: false, status, message: error?.message || "You do not have permission for this." };
  if (status === 404 && !error?.code) return { ok: false, status, message: "The API does not have sales targets yet. Restart the backend after running its migration." };
  return { ok: false, status, message: error?.message ? `${what}: ${error.message}` : `${what}. Try again.` };
}

async function run(what, fn) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  try {
    return { ok: true, data: await fn(user) };
  } catch (error) {
    return failure(error, what);
  }
}

const reasonError = (reason) => (String(reason ?? "").trim().length < 5 ? { ok: false, message: "Give a reason of at least 5 characters." } : null);

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** filters: the lead sheet's { from, to, agentName } (see salesTargetSummary). */
export async function salesTargetSummaryAction(agentId, filters = {}) {
  return run("Could not load the sales targets", (user) =>
    salesTargetSummary(user, {
      agentId: ID.test(agentId ?? "") ? agentId : undefined,
      agentName: !agentId && typeof filters.agentName === "string" ? filters.agentName.slice(0, 150) : undefined,
      from: DATE.test(filters.from ?? "") ? filters.from : undefined,
      to: DATE.test(filters.to ?? "") ? filters.to : undefined,
    }),
  );
}

export async function salesTargetDetailsAction({ agentId, type, scope, month, date } = {}) {
  return run("Could not load the details", (user) =>
    salesTargetDetails(user, {
      agentId: ID.test(agentId ?? "") ? agentId : undefined,
      type: ["orders", "daily", "adjustments", "delivered"].includes(type) ? type : "orders",
      scope: scope === "today" ? "today" : "month",
      month: MONTH.test(month ?? "") ? month : undefined,
      date: DAY.test(date ?? "") ? date : undefined,
    }),
  );
}

export async function salesTargetConfigAction() {
  return run("Could not load the target settings", (user) => salesTargetConfig(user));
}

/** baseDailyTarget null puts the agent back on the role default. The monthly target is base x working days. */
export async function saveAgentTargetAction({ agentId, month, baseDailyTarget, reason }) {
  if (!ID.test(agentId ?? "") || !MONTH.test(month ?? "")) return { ok: false, message: "Pick an agent and a month." };
  const base = baseDailyTarget === null ? null : Number(baseDailyTarget);
  if (base !== null && !(base > 0)) return { ok: false, message: "Enter a daily target above 0." };
  return reasonError(reason) ?? run("Could not save the target", (user) => saveAgentTarget(user, { agentId, month, baseDailyTarget: base, reason: String(reason).trim() }));
}

export async function saveRoleTargetAction({ roleKey, fromMonth, baseDailyTarget, reason }) {
  if (!["sales_intern", "junior_sales_executive"].includes(roleKey) || !MONTH.test(fromMonth ?? "")) return { ok: false, message: "Pick a role and a month." };
  if (!(Number(baseDailyTarget) > 0)) return { ok: false, message: "Enter a daily target above 0." };
  return reasonError(reason) ?? run("Could not save the role target", (user) => saveRoleTarget(user, { roleKey, fromMonth, baseDailyTarget: Number(baseDailyTarget), reason: String(reason).trim() }));
}

export async function addCalendarDayAction({ date, agentId, kind, note, reason }) {
  if (!DAY.test(date ?? "")) return { ok: false, message: "Pick a date." };
  if (!["HOLIDAY", "LEAVE", "WORKING_DAY"].includes(kind)) return { ok: false, message: "Pick what the day is." };
  if (agentId && !ID.test(agentId)) return { ok: false, message: "Pick an agent." };
  return reasonError(reason) ?? run("Could not save the day", (user) => addCalendarDay(user, { date, agentId, kind, note: String(note ?? "").trim().slice(0, 255), reason: String(reason).trim() }));
}

export async function removeCalendarDayAction({ id, reason }) {
  if (!(Number(id) > 0)) return { ok: false, message: "Pick a calendar entry." };
  return reasonError(reason) ?? run("Could not remove the day", (user) => removeCalendarDay(user, { id: Number(id), reason: String(reason).trim() }));
}
