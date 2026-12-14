"use server";

import { revalidatePath } from "next/cache";
import { getCurrentAdmin } from "@/lib/auth/session";
import { bulkReleaseNotes, markReleaseNotesSeen, releaseNotesUnseen, syncReleaseNotes, updateReleaseNote } from "@/lib/services/admin/release-notes";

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
