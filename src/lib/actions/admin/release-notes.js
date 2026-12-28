"use server";

import { revalidatePath } from "next/cache";
import { getCurrentAdmin } from "@/lib/auth/session";
import {
  addFeatureDocItems,
  bulkReleaseNotes,
  createFeatureDoc,
  generateDevPrompt,
  getDevContext,
  markReleaseNotesSeen,
  regenerateReleaseDoc,
  releaseNotesUnseen,
  syncReleaseNotes,
  triggerDevAnalysis,
  updateDevFeature,
  updateReleaseDoc,
  updateReleaseNote,
} from "@/lib/services/admin/release-notes";

const expired = { ok: false, message: "Your session has expired. Please log in again." };
const failed = (error, fallback) => ({ ok: false, message: error?.status === 403 ? "Only a super admin can do this." : error?.message || fallback });

/** Top-bar count: Big updates published since this admin last opened the page. */
export async function releaseNotesUnseenAction() {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  try {
    return { ok: true, ...(await releaseNotesUnseen(user)) };
  } catch {
    return { ok: false, big: 0, all: 0 };
  }
}

export async function releaseNotesSeenAction() {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  try {
    await markReleaseNotesSeen(user);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

/** Super admin: change the wording, Big / Small, or publish / hide one update. */
export async function updateReleaseNoteAction(id, values) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  try {
    const note = await updateReleaseNote(user, id, values);
    revalidatePath("/admin/updates");
    return { ok: true, note };
  } catch (error) {
    return failed(error, "Could not save the update.");
  }
}

export async function bulkReleaseNotesAction(ids, status) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  try {
    const result = await bulkReleaseNotes(user, ids, status);
    revalidatePath("/admin/updates");
    return { ok: true, ...result };
  } catch (error) {
    return failed(error, "Could not change the updates.");
  }
}

export async function syncReleaseNotesAction() {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  try {
    const result = await syncReleaseNotes(user);
    revalidatePath("/admin/updates");
    return { ok: Boolean(result?.ok), ...result };
  } catch (error) {
    return failed(error, "Could not read GitHub.");
  }
}

/** Super admin: a feature doc (e.g. Bulk Orders) from changes picked in the audit; OpenAI writes it straight away. */
export async function createFeatureDocAction(itemIds, title) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  try {
    const doc = await createFeatureDoc(user, { itemIds, title: title || undefined });
    revalidatePath("/admin/updates");
    return { ok: true, doc };
  } catch (error) {
    return failed(error, "Could not create the document.");
  }
}

export async function addFeatureDocItemsAction(id, itemIds) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  try {
    const doc = await addFeatureDocItems(user, id, itemIds);
    revalidatePath("/admin/updates");
    return { ok: true, doc };
  } catch (error) {
    return failed(error, "Could not add the changes.");
  }
}

export async function updateReleaseDocAction(id, values) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  try {
    const doc = await updateReleaseDoc(user, id, values);
    revalidatePath(`/admin/updates/docs/${id}`);
    revalidatePath("/admin/updates");
    return { ok: true, doc };
  } catch (error) {
    return failed(error, "Could not save the document.");
  }
}

export async function regenerateReleaseDocAction(id) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  try {
    const doc = await regenerateReleaseDoc(user, id);
    revalidatePath(`/admin/updates/docs/${id}`);
    return { ok: true, doc };
  } catch (error) {
    return failed(error, "Could not write the document again.");
  }
}

export async function getDevContextAction(platform = "website") {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  try {
    return { ok: true, context: await getDevContext(user, platform) };
  } catch (error) {
    return failed(error, "Could not load development context.");
  }
}

export async function triggerDevAnalysisAction(body = {}) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  try {
    const result = await triggerDevAnalysis(user, body);
    revalidatePath("/admin/updates");
    return { ok: true, result };
  } catch (error) {
    return failed(error, "Could not run development context analysis.");
  }
}

export async function generateDevPromptAction(body) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  try {
    const result = await generateDevPrompt(user, body);
    return { ok: true, result };
  } catch (error) {
    return failed(error, "Could not generate context-aware prompt.");
  }
}

export async function updateDevFeatureAction(id, values) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  try {
    const feature = await updateDevFeature(user, id, values);
    revalidatePath("/admin/updates");
    return { ok: true, feature };
  } catch (error) {
    return failed(error, "Could not update feature status.");
  }
}
