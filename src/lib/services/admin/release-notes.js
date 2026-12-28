import "server-only";
import { api } from "@/lib/api";

/* Marketplace, App & Seller Updates (API /admin/release-notes): release notes of the website, the mobile app and the seller panel. */

export async function listReleaseNotes(user, params = {}) {
  const { data } = await api("admin/release-notes", { token: user.token, query: params });
  return data ?? null;
}

export async function releaseNotesUnseen(user) {
  const { data } = await api("admin/release-notes/unseen", { token: user.token });
  return data ?? { big: 0, all: 0 };
}

export async function markReleaseNotesSeen(user) {
  await api("admin/release-notes/seen", { token: user.token, method: "POST", body: {} });
}

export async function updateReleaseNote(user, id, body) {
  const { data } = await api(`admin/release-notes/${encodeURIComponent(id)}`, { token: user.token, method: "PATCH", body });
  return data;
}

export async function bulkReleaseNotes(user, ids, status) {
  const { data } = await api("admin/release-notes/bulk", { token: user.token, method: "POST", body: { ids, status } });
  return data;
}

export async function syncReleaseNotes(user) {
  const { data } = await api("admin/release-notes/sync", { token: user.token, method: "POST", body: {} });
  return data;
}

/* ---------- docs: release docs (per platform per day, automatic) and feature docs (built from picked changes) ---------- */

export async function listReleaseDocs(user, params = {}) {
  const { data } = await api("admin/release-notes/docs", { token: user.token, query: params });
  return data ?? null;
}

export async function getReleaseDoc(user, id) {
  const { data } = await api(`admin/release-notes/docs/${encodeURIComponent(id)}`, { token: user.token });
  return data ?? null;
}

export async function createFeatureDoc(user, body) {
  const { data } = await api("admin/release-notes/docs", { token: user.token, method: "POST", body });
  return data;
}

export async function addFeatureDocItems(user, id, itemIds) {
  const { data } = await api(`admin/release-notes/docs/${encodeURIComponent(id)}/items`, { token: user.token, method: "POST", body: { itemIds } });
  return data;
}

export async function updateReleaseDoc(user, id, body) {
  const { data } = await api(`admin/release-notes/docs/${encodeURIComponent(id)}`, { token: user.token, method: "PATCH", body });
  return data;
}

export async function regenerateReleaseDoc(user, id) {
  const { data } = await api(`admin/release-notes/docs/${encodeURIComponent(id)}/regenerate`, { token: user.token, method: "POST", body: {} });
  return data;
}

/* ---------- Development Intelligence & Context KB ---------- */

export async function getDevContext(user, platform = "website") {
  const { data } = await api("admin/release-notes/context", { token: user.token, query: { platform } });
  return data ?? null;
}

export async function triggerDevAnalysis(user, body = {}) {
  const { data } = await api("admin/release-notes/context/analyze", { token: user.token, method: "POST", body });
  return data;
}

export async function generateDevPrompt(user, body) {
  const { data } = await api("admin/release-notes/context/prompt", { token: user.token, method: "POST", body });
  return data;
}

export async function updateDevFeature(user, id, body) {
  const { data } = await api(`admin/release-notes/context/features/${encodeURIComponent(id)}`, { token: user.token, method: "PATCH", body });
  return data;
}
