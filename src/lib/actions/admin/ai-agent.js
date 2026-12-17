"use server";

import { revalidatePath } from "next/cache";
import { getCurrentAdmin } from "@/lib/auth/session";
import { AI_AGENT_PATH, CONSENT_SOURCES, REVIEW_SCORES, aiAgentRights } from "@/lib/content/admin/ai-agent";
import {
  agentBulkConsent,
  agentCall,
  agentCatalogSearch,
  agentCreateOffer,
  agentSetOfferActive,
  agentUpdateOffer,
  agentConsent,
  agentDncAdd,
  agentDncRemove,
  agentEmergencyStop,
  agentReview,
  agentSaveSettings,
  agentStartCall,
} from "@/lib/services/admin/ai-agent";

/*
 * AI Sales Calls actions. Never trust the client: every action re-checks the admin's
 * rights (aiAgentRights) and validates its input before the agent is called.
 */

const expired = { ok: false, message: "Your session has expired. Please log in again." };
const DENIED = { ok: false, message: "You do not have permission to perform this action." };
const SUPER_ONLY = { ok: false, message: "Only a super admin can do this." };

const isId = (v) => /^\d{1,12}$/.test(String(v ?? "")) && Number(v) > 0;
const mobileOf = (v) => {
  const m = String(v ?? "").replace(/\D/g, "").slice(-10);
  return /^[6-9]\d{9}$/.test(m) ? m : null;
};
const clip = (v, n) => String(v ?? "").trim().slice(0, n);

async function run(level, work, { refresh = true } = {}) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  const rights = aiAgentRights(user);
  if (!rights[level]) return level === "manage" ? SUPER_ONLY : DENIED;
  try {
    const data = await work(user);
    if (refresh) revalidatePath(AI_AGENT_PATH);
    return { ok: true, data };
  } catch (error) {
    return { ok: false, message: error?.message || "The AI calling agent could not do that. Try again." };
  }
}

/** One call: status, recording, transcript, saved fields, automatic checks, review. */
export async function aiCallDetailAction(id) {
  if (!isId(id)) return { ok: false, message: "Invalid call." };
  return run("view", (user) => agentCall(user, id), { refresh: false });
}

/** Call one CRM lead now. A blocked call is not an error: data.status === "blocked" with data.reason. */
export async function aiStartCallAction(crmLeadId) {
  if (!isId(crmLeadId)) return { ok: false, message: "Pick a lead." };
  return run("edit", (user) => agentStartCall(user, crmLeadId));
}

export async function aiConsentAction({ crmLeadId, mobile, status, source, proofRef } = {}) {
  if (!["granted", "revoked"].includes(status)) return { ok: false, message: "Choose consent given or withdrawn." };
  if (!CONSENT_SOURCES.some((s) => s.value === source)) return { ok: false, message: "Choose how the customer gave consent." };
  const proof = clip(proofRef, 500);
  if (source === "other" && proof.length < 5) return { ok: false, message: "Write the proof (who, when, where) for 'Other'." };
  const m = mobile ? mobileOf(mobile) : null;
  if (mobile && !m) return { ok: false, message: "Enter a valid 10-digit mobile number." };
  if (!m && !isId(crmLeadId)) return { ok: false, message: "Pick a lead or enter a mobile number." };
  return run("edit", (user) => agentConsent(user, { crmLeadId: m ? undefined : crmLeadId, mobile: m ?? undefined, status, source, proofRef: proof || undefined }));
}

export async function aiBulkConsentAction({ crmLeadIds, source, proofRef } = {}) {
  const ids = [...new Set((Array.isArray(crmLeadIds) ? crmLeadIds : []).filter(isId).map(Number))];
  if (!ids.length) return { ok: false, message: "Select at least one lead." };
  if (ids.length > 500) return { ok: false, message: "Select at most 500 leads at a time." };
  if (!CONSENT_SOURCES.some((s) => s.value === source)) return { ok: false, message: "Choose how the customers gave consent." };
  const proof = clip(proofRef, 500);
  if (source === "other" && proof.length < 5) return { ok: false, message: "Write the proof for 'Other'." };
  return run("edit", (user) => agentBulkConsent(user, { crmLeadIds: ids, status: "granted", source, proofRef: proof || undefined }));
}

export async function aiDncAddAction({ crmLeadId, mobile, reason } = {}) {
  const why = clip(reason, 255);
  if (why.length < 3) return { ok: false, message: "Write a short reason." };
  const m = mobile ? mobileOf(mobile) : null;
  if (mobile && !m) return { ok: false, message: "Enter a valid 10-digit mobile number." };
  if (!m && !isId(crmLeadId)) return { ok: false, message: "Pick a lead or enter a mobile number." };
  return run("edit", (user) => agentDncAdd(user, { crmLeadId: m ? undefined : crmLeadId, mobile: m ?? undefined, reason: why }));
}

export async function aiDncRemoveAction(ref, reason) {
  if (!/^[0-9a-f]{16}$/.test(String(ref ?? ""))) return { ok: false, message: "Invalid entry." };
  const why = clip(reason, 255);
  if (why.length < 5) return { ok: false, message: "Write a reason of at least 5 characters." };
  return run("manage", (user) => agentDncRemove(user, ref, why));
}

export async function aiReviewAction(id, review = {}) {
  if (!isId(id)) return { ok: false, message: "Invalid call." };
  const body = {};
  for (const { key } of REVIEW_SCORES) {
    const v = Number(review[key]);
    if (review[key] !== undefined && review[key] !== null && review[key] !== "") {
      if (!Number.isInteger(v) || v < 1 || v > 5) return { ok: false, message: "Scores are 1 to 5." };
      body[key] = v;
    }
  }
  if (typeof review.extractionCorrect === "boolean") body.extraction_correct = review.extractionCorrect;
  const notes = clip(review.notes, 1000);
  if (notes) body.notes = notes;
  if (!Object.keys(body).length) return { ok: false, message: "Give at least one score or a note." };
  return run("edit", (user) => agentReview(user, id, { ...body, reviewer: clip(user.name || `Admin ${user.id}`, 80) }));
}

export async function aiSaveSettingsAction(changes) {
  const clean = {};
  for (const [k, v] of Object.entries(changes && typeof changes === "object" ? changes : {})) {
    if (!/^[a-z_]{3,40}$/.test(k)) continue;
    if (typeof v === "boolean" || (typeof v === "number" && Number.isFinite(v))) clean[k] = v;
    else if (typeof v === "string") clean[k] = clip(v, 60);
  }
  if (!Object.keys(clean).length) return { ok: false, message: "Nothing changed." };
  return run("manage", (user) => agentSaveSettings(user, clean));
}

/** ON: anyone who may call (edit). OFF (resume calling): super admin only. */
export async function aiEmergencyStopAction(on, reason) {
  const why = clip(reason, 255);
  if (!on && why.length < 5) return { ok: false, message: "Write why calling can resume (at least 5 characters)." };
  return run(on ? "edit" : "manage", (user) => agentEmergencyStop(user, Boolean(on), why || undefined));
}

// ---------------------------------------------------------------- products and offers (Phase 4)

/** Live CRM prices and pack sizes, exactly what the agent would be told. */
export async function aiCatalogSearchAction(q) {
  const text = clip(q, 80);
  if (text.length < 2) return { ok: false, message: "Type at least 2 letters." };
  return run("view", (user) => agentCatalogSearch(user, text), { refresh: false });
}

const OFFER_TYPES = ["free_delivery", "free_item", "percent", "flat", "bulk_percent"];
const num = (v) => (v === "" || v == null ? null : Number(v));

/** Create (no id) or change an offer. Any change switches it OFF until a super admin switches it on again. */
export async function aiOfferSaveAction(id, input = {}) {
  if (id != null && !isId(id)) return { ok: false, message: "Invalid offer." };
  if (!OFFER_TYPES.includes(input.offerType)) return { ok: false, message: "Choose the kind of offer." };
  const scope = ["sku", "product", "category", "all"].includes(input.scope) ? input.scope : "all";
  const offer = {
    product_ref: scope === "product" || scope === "sku" ? clip(input.productRef, 64) || null : null,
    sku: scope === "sku" ? clip(input.sku, 100) || null : null,
    category: scope === "category" ? clip(input.category, 120) || null : null,
    ladder_level: Number(input.ladderLevel),
    offer_type: input.offerType,
    value: num(input.value) ?? 0,
    min_qty: num(input.minQty) ?? 1,
    floor_price: num(input.floorPrice),
    description: clip(input.description, 255),
    valid_from: /^\d{4}-\d{2}-\d{2}$/.test(input.validFrom ?? "") ? input.validFrom : null,
    valid_to: /^\d{4}-\d{2}-\d{2}$/.test(input.validTo ?? "") ? input.validTo : null,
  };
  if (!Number.isInteger(offer.ladder_level) || offer.ladder_level < 1 || offer.ladder_level > 5) return { ok: false, message: "Step must be 1 to 5." };
  if ([offer.value, offer.min_qty, offer.floor_price ?? 0].some((n) => !Number.isFinite(n) || n < 0)) return { ok: false, message: "Numbers cannot be negative." };
  if (scope !== "all" && !(offer.product_ref || offer.category)) return { ok: false, message: "Pick the product or category." };
  if (offer.description.length < 5) return { ok: false, message: "Write what the agent may say (at least 5 characters)." };
  return run("manage", (user) => (id == null ? agentCreateOffer(user, offer) : agentUpdateOffer(user, id, offer)));
}

export async function aiOfferActiveAction(id, on) {
  if (!isId(id)) return { ok: false, message: "Invalid offer." };
  return run("manage", (user) => agentSetOfferActive(user, id, Boolean(on)));
}
