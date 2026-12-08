import "server-only";
import { api, apiBase, ApiError } from "@/lib/api";

/* CMS > Corporate Website: images of the corporate site (corporate-page-bharatagrolink). */
const BASE = "admin/cms/corporate-site";
export const CORPORATE_SITE_PAGE = "newhomepage_website.php";
// Where the corporate website runs: its built-in photos are previewed from there, and "View page" opens it.
export const CORPORATE_SITE_URL = (process.env.CORPORATE_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

function failure(error, fallback) {
  if (!(error instanceof ApiError)) return { ok: false, message: fallback };
  return { ok: false, message: error.message, status: error.status, code: error.code, details: error.details };
}

async function attempt(fn) {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    return failure(error, "The corporate website settings could not be reached.");
  }
}

export async function getCorporateImages(user) {
  try {
    const res = await api(`${BASE}/images`, { token: user.token });
    return { slots: res.data?.slots ?? [] };
  } catch (error) {
    return { error };
  }
}

export const saveCorporateImage = (key, formData, user) =>
  attempt(async () => {
    const response = await fetch(`${apiBase()}/${BASE}/images/${encodeURIComponent(key)}`, {
      method: "PUT",
      cache: "no-store",
      headers: { Accept: "application/json", Authorization: `Bearer ${user.token}` },
      body: formData,
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || payload?.success === false) {
      throw new ApiError(payload?.message || `Request failed (${response.status})`, { code: payload?.code, status: response.status, details: payload?.details });
    }
    return payload?.data;
  });

export const resetCorporateImage = (key, user) =>
  attempt(async () => (await api(`${BASE}/images/${encodeURIComponent(key)}`, { token: user.token, method: "DELETE" })).data);

/* Contact information of the corporate site. */
export async function getCorporateInfo(user) {
  try {
    const res = await api(`${BASE}/info`, { token: user.token });
    return { info: res.data?.info ?? null };
  } catch (error) {
    return { error };
  }
}

export const saveCorporateInfo = (info, user) => attempt(async () => (await api(`${BASE}/info`, { token: user.token, method: "PUT", body: info })).data);

/* Contact Us enquiries. */
export async function getCorporateEnquiries(user, filters = {}) {
  try {
    const res = await api(`${BASE}/enquiries`, { token: user.token, query: filters });
    return res.data ?? { items: [], total: 0, counts: {} };
  } catch (error) {
    return { error };
  }
}

export const updateCorporateEnquiry = (id, body, user) =>
  attempt(async () => (await api(`${BASE}/enquiries/${Number(id)}`, { token: user.token, method: "PATCH", body })).data);

/* Page content (texts and cards) of the corporate site's pages: Our Business, Digital Ecosystem. */
export async function getCorporatePages(user) {
  try {
    const res = await api(`${BASE}/pages`, { token: user.token });
    return { pages: res.data?.pages ?? [] };
  } catch (error) {
    return { error };
  }
}

export async function getCorporatePage(key, user) {
  try {
    const res = await api(`${BASE}/pages/${encodeURIComponent(key)}`, { token: user.token });
    return { page: res.data ?? null };
  } catch (error) {
    return { error };
  }
}

export const saveCorporatePage = (key, content, user) =>
  attempt(async () => (await api(`${BASE}/pages/${encodeURIComponent(key)}`, { token: user.token, method: "PUT", body: { content } })).data);

export const resetCorporatePage = (key, user) =>
  attempt(async () => (await api(`${BASE}/pages/${encodeURIComponent(key)}`, { token: user.token, method: "DELETE" })).data);

/** A card photo: uploaded on its own, returns { url } for the card. */
export const uploadCorporateCardImage = (formData, user) =>
  attempt(async () => {
    const response = await fetch(`${apiBase()}/${BASE}/uploads`, {
      method: "POST",
      cache: "no-store",
      headers: { Accept: "application/json", Authorization: `Bearer ${user.token}` },
      body: formData,
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || payload?.success === false) {
      throw new ApiError(payload?.message || `Request failed (${response.status})`, { code: payload?.code, status: response.status, details: payload?.details });
    }
    return payload?.data;
  });
