import "server-only";
import { api, apiBase, ApiError } from "@/lib/api";

/**
 * Accounts > Settings > Templates (Zoho's PDF Templates, task #140) on the admin API /admin/finance/ledger/templates:
 *   GET /types · GET /?type&status · GET|PATCH|DELETE /:id · POST / (gallery or clone) · POST /:id/default · POST /:id/active
 *   GET /:id/preview · POST /preview  (HTML of the sample document printed with the template)
 */

const PATH = "admin/finance/ledger/templates";

async function read(path, user, query, what) {
  try {
    const { data } = await api(`${PATH}${path}`, { token: user.token, query });
    return { ok: true, data };
  } catch (error) {
    return { ok: false, message: error instanceof ApiError ? error.message : `Could not load ${what} from the admin API.` };
  }
}

async function write(path, user, method, body, fallback) {
  try {
    const { data } = await api(`${PATH}${path}`, { token: user.token, method, body });
    return { ok: true, data };
  } catch (error) {
    return { ok: false, message: error instanceof ApiError ? error.message : fallback };
  }
}

export const getTemplateTypes = (user) => read("/types", user, {}, "the template types");
export const getTemplates = (type, status, user) => read("", user, { type, status }, "the templates");
export const getTemplate = (id, user) => read(`/${Number.parseInt(id, 10) || 0}`, user, {}, "the template");

export const createTemplate = (body, user) => write("", user, "POST", body, "Could not add the template.");
export const updateTemplate = (id, body, user) => write(`/${Number.parseInt(id, 10) || 0}`, user, "PATCH", body, "Could not save the template.");
export const setDefaultTemplate = (id, user) => write(`/${Number.parseInt(id, 10) || 0}/default`, user, "POST", {}, "Could not make it the default.");
export const setTemplateActive = (id, active, user) => write(`/${Number.parseInt(id, 10) || 0}/active`, user, "POST", { active }, "Could not change the status.");
export const deleteTemplate = (id, user) => write(`/${Number.parseInt(id, 10) || 0}`, user, "DELETE", undefined, "Could not delete the template.");

/** { ok, html } of a template preview: { id } (saved), { id, settings } (unsaved edits) or { type, layout } (gallery). */
export async function previewTemplate(body, user) {
  try {
    const response = await fetch(`${apiBase()}/${PATH}/preview`, {
      method: "POST", cache: "no-store",
      headers: { "Content-Type": "application/json", Accept: "text/html", Authorization: `Bearer ${user.token}` },
      body: JSON.stringify(body),
    });
    const text = await response.text();
    if (!response.ok) {
      let message = "Could not build the preview.";
      try { message = JSON.parse(text).message || message; } catch { /* not JSON */ }
      return { ok: false, message };
    }
    return { ok: true, html: text };
  } catch {
    return { ok: false, message: "Could not build the preview." };
  }
}
