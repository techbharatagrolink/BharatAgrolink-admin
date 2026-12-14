"use server";

import { revalidatePath } from "next/cache";
import { getCurrentAdmin } from "@/lib/auth/session";
import { crmActivity, crmLeadTimeline, deleteLeadImage, leadLookup, syncAisensy, uploadLeadImage } from "@/lib/services/admin/crm-sheet";
import { getLeadEditForm, getLeadProfile, saveLeadEditForm } from "@/lib/services/admin/pipeline";

const expired = { ok: false, message: "Your session has expired. Please log in again." };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Activity feed of the lead sheet (right side panel), reloaded by the panel every minute. */
export async function crmActivityAction({ from, to, agentId } = {}) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  try {
    const data = await crmActivity(user, {
      from: DAY.test(from ?? "") ? from : undefined,
      to: DAY.test(to ?? "") ? to : undefined,
      agentId: Number(agentId) > 0 ? Number(agentId) : undefined,
    });
    return { ok: true, data: data ?? { agents: [], entries: [] } };
  } catch (error) {
    const status = error?.status;
    if (status === 401) return expired;
    if (status === 403) return { ok: false, message: "Your role has no CRM access. Ask a super admin to grant a CRM screen." };
    if (status === 404) return { ok: false, message: "The API does not have the activity feed yet. Restart the backend." };
    return { ok: false, message: error?.message ? `Could not load the activity: ${error.message}` : "Could not load the activity. Try again." };
  }
}

/** One lead's timeline for the Team activity panel (clicking a lead there). */
export async function crmLeadTimelineAction(id) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (!(Number(id) > 0)) return { ok: false, message: "Pick a lead." };
  try {
    return { ok: true, data: await crmLeadTimeline(user, Number(id)) };
  } catch (error) {
    if (error?.status === 401) return expired;
    if (error?.status === 403) return { ok: false, message: "Your role has no CRM access." };
    if (error?.status === 404) return { ok: false, message: "This lead was not found (or the backend needs a restart)." };
    return { ok: false, message: error?.message ? `Could not load the lead: ${error.message}` : "Could not load the lead. Try again." };
  }
}

/** "Add lead" form: what is already known about a 10-digit mobile (existing lead, account, last order). */
export async function leadLookupAction(mobile) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  const m = String(mobile ?? "").replace(/\D/g, "").slice(-10);
  if (!/^[6-9]\d{9}$/.test(m)) return { ok: false, message: "Enter a 10-digit mobile." };
  try {
    return { ok: true, data: await leadLookup(user, m) };
  } catch (error) {
    return { ok: false, message: error?.message || "Could not look the number up." };
  }
}

export async function syncAisensyAction() {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  const result = await syncAisensy(user);
  if (result.ok && ((result.created || 0) > 0 || (result.updated || 0) > 0)) revalidatePath("/admin/crm/leads");
  return result;
}

export async function uploadLeadImageAction(id, formData) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  const result = await uploadLeadImage(id, formData, user);
  if (result.ok) revalidatePath(`/admin/crm/leads/${id}`);
  return result;
}

export async function deleteLeadImageAction(id, attachmentId) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  const result = await deleteLeadImage(id, attachmentId, user);
  if (result.ok) revalidatePath(`/admin/crm/leads/${id}`);
  return result;
}

/** Customer profile modal of the lead sheet: GET /admin/crm/leads/{id}/profile for the signed-in admin. */
export async function leadProfileAction(id) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (!/^\d+$/.test(String(id ?? ""))) return { ok: false, message: "Invalid lead." };
  try {
    const data = await getLeadProfile(String(id), user);
    return data ? { ok: true, data } : { ok: false, notFound: true, message: "This lead does not exist, or it is assigned to another executive." };
  } catch (error) {
    return { ok: false, message: error?.message || "The CRM service did not answer. Try again." };
  }
}

/** "Edit CRM Lead" modal: load the form. */
export async function leadEditFormAction(id) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (!/^\d+$/.test(String(id ?? ""))) return { ok: false, message: "Invalid lead." };
  return getLeadEditForm(String(id), user);
}

/** "Edit CRM Lead" modal: save, then refresh the sheet and the lead page. */
export async function saveLeadEditAction(id, values) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (!/^\d+$/.test(String(id ?? ""))) return { ok: false, message: "Invalid lead." };
  const result = await saveLeadEditForm(String(id), values, user);
  if (result.ok) {
    revalidatePath("/admin/crm/leads");
    revalidatePath(`/admin/crm/leads/${id}`);
  }
  return result;
}
