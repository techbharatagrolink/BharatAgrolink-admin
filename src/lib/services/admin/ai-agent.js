import "server-only";

/**
 * AI Calling Agent: a separate service with its own database. It reads the CRM sheet
 * read-only and never writes to the CRM.
 *
 * Only this server talks to the agent; the browser never sees AI_AGENT_API_KEY.
 * Every request names the acting admin (X-Actor-Id = admin_login.seller_id), so the
 * agent's audit log records who did what.
 *
 * Runtime settings (Dokploy env, like API_URL):
 *   AI_AGENT_URL      e.g. https://ai.<domain>
 *   AI_AGENT_API_KEY  the agent's AGENT_API_KEY
 */

// Computed keys, so the runtime value is used instead of one inlined at build time.
const env = (name) => process.env[name];

const TIMEOUT_MS = 20_000;

export class AgentError extends Error {
  constructor(message, { status, code } = {}) {
    super(message);
    this.name = "AgentError";
    this.status = status;
    this.code = code;
  }
}

export function agentConfigured() {
  return Boolean(env("AI_AGENT_URL") && env("AI_AGENT_API_KEY"));
}

/** FastAPI error body -> one readable line ({detail: "..."} or a validation list). */
function detailMessage(detail) {
  if (!detail) return null;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d) => [Array.isArray(d?.loc) ? d.loc.filter((p) => p !== "body").join(".") : "", d?.msg].filter(Boolean).join(": "))
      .filter(Boolean)
      .join("; ");
  }
  if (typeof detail === "object") return Object.entries(detail).map(([k, v]) => `${k}: ${v}`).join(", ");
  return String(detail);
}

async function agent(user, path, { method = "GET", body, query } = {}) {
  const base = String(env("AI_AGENT_URL") ?? "").trim().replace(/\/+$/, "");
  const key = env("AI_AGENT_API_KEY");
  if (!base || !key) {
    throw new AgentError("The AI calling agent is not set up on this server yet (AI_AGENT_URL and AI_AGENT_API_KEY).", { status: 503, code: "NOT_CONFIGURED" });
  }
  const url = new URL(`${base}/${path.replace(/^\/+/, "")}`);
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        Accept: "application/json",
        "X-API-Key": key,
        ...(user?.id != null ? { "X-Actor-Id": String(user.id) } : {}),
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    console.error(`[ai agent] ${method} ${url.pathname} failed: ${error?.cause?.code || error?.name || error?.message}`);
    throw new AgentError("The AI calling agent is not reachable right now. Try again shortly.", { status: 503, code: "UNREACHABLE" });
  }

  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }
  if (!response.ok) {
    if (response.status === 401) console.error("[ai agent] the agent refused AI_AGENT_API_KEY");
    const message = response.status === 401 ? "The AI calling agent refused this server's key (check AI_AGENT_API_KEY)." : detailMessage(payload?.detail);
    throw new AgentError(message || `The AI calling agent answered ${response.status}.`, { status: response.status });
  }
  return payload;
}

// ---------------------------------------------------------------- reads
export const agentDashboard = (user) => agent(user, "dashboard");

export const agentLeads = (user, { search, crmStatus, priority, followup, createdFrom, createdTo, limit = 50, offset = 0 } = {}) =>
  agent(user, "crm/leads", { query: { search, crm_status: crmStatus, priority, followup, created_from: createdFrom, created_to: createdTo, limit, offset } });

export const agentCalls = (user, { status, dateFrom, dateTo, crmLeadId, interest, limit = 50, offset = 0 } = {}) =>
  agent(user, "calls", { query: { status, date_from: dateFrom, date_to: dateTo, crm_lead_id: crmLeadId, interest, limit, offset } });

export const agentCall = (user, id) => agent(user, `calls/${Number(id)}`);

export const agentDnc = (user, { search, limit = 100, offset = 0 } = {}) => agent(user, "dnc", { query: { search, limit, offset } });

export const agentSettings = (user) => agent(user, "settings");

// ---------------------------------------------------------------- changes
export const agentStartCall = (user, crmLeadId, { language } = {}) =>
  agent(user, "calls", { method: "POST", body: { crm_lead_id: Number(crmLeadId), ...(language ? { language } : {}) } });

export const agentConsent = (user, { crmLeadId, mobile, status, source, proofRef }) =>
  agent(user, "consents", {
    method: "POST",
    body: { ...(crmLeadId ? { crm_lead_id: Number(crmLeadId) } : {}), ...(mobile ? { mobile } : {}), status, source, ...(proofRef ? { proof_ref: proofRef } : {}) },
  });

export const agentBulkConsent = (user, { crmLeadIds, status = "granted", source, proofRef }) =>
  agent(user, "consents/bulk", { method: "POST", body: { crm_lead_ids: crmLeadIds.map(Number), status, source, ...(proofRef ? { proof_ref: proofRef } : {}) } });

export const agentDncAdd = (user, { crmLeadId, mobile, reason }) =>
  agent(user, "dnc", { method: "POST", body: { ...(crmLeadId ? { crm_lead_id: Number(crmLeadId) } : {}), ...(mobile ? { mobile } : {}), reason } });

export const agentDncRemove = (user, ref, reason) => agent(user, `dnc/${encodeURIComponent(ref)}/remove`, { method: "POST", body: { reason } });

export const agentReview = (user, id, review) => agent(user, `calls/${Number(id)}/review`, { method: "POST", body: review });

export const agentSaveSettings = (user, changes) => agent(user, "settings", { method: "PUT", body: { changes } });

export const agentEmergencyStop = (user, on, reason) => agent(user, "emergency-stop", { method: "POST", body: { on: Boolean(on), ...(reason ? { reason } : {}) } });

// ---------------------------------------------------------------- products and offers (Phase 4)
export const agentCatalogSearch = (user, q) => agent(user, "catalog/search", { query: { q, limit: 10 } });

export const agentOffers = (user) => agent(user, "offers");

export const agentCreateOffer = (user, offer) => agent(user, "offers", { method: "POST", body: offer });

export const agentUpdateOffer = (user, id, offer) => agent(user, `offers/${Number(id)}`, { method: "PUT", body: offer });

export const agentSetOfferActive = (user, id, on) => agent(user, `offers/${Number(id)}/active`, { method: "POST", body: { on: Boolean(on) } });
