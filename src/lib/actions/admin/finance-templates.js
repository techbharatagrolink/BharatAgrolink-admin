"use server";

import { revalidatePath } from "next/cache";
import { assertPermission } from "@/lib/auth/session";
import {
  createTemplate, deleteTemplate, previewTemplate, setDefaultTemplate, setTemplateActive, updateTemplate,
} from "@/lib/services/admin/finance-templates";

const BASE = "/admin/accounts/settings/templates";

async function guarded(action, run) {
  const check = await assertPermission("finance.books", action);
  if (!check.ok) return { ok: false, message: check.message };
  const result = await run(check.user);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}

/** "+ New" from the gallery ({ type, layout, name }) or Clone ({ from }). */
export async function createTemplateAction(body) {
  if (!body || typeof body !== "object") return { ok: false, message: "Invalid request." };
  return guarded("edit", (user) => createTemplate(body, user));
}

export async function saveTemplateAction(id, body) {
  if (!body || typeof body !== "object") return { ok: false, message: "Invalid request." };
  return guarded("edit", (user) => updateTemplate(id, { name: body.name, settings: body.settings }, user));
}

export const setDefaultTemplateAction = async (id) => guarded("edit", (user) => setDefaultTemplate(id, user));
export const setTemplateActiveAction = async (id, active) => guarded("edit", (user) => setTemplateActive(id, !!active, user));
export const deleteTemplateAction = async (id) => guarded("delete", (user) => deleteTemplate(id, user));

/** The editor's "Refresh Preview": the sample printed with the unsaved settings. Read-only. */
export async function previewTemplateAction(body) {
  const check = await assertPermission("finance.books", "view");
  if (!check.ok) return { ok: false, message: check.message };
  if (!body || typeof body !== "object") return { ok: false, message: "Invalid request." };
  return previewTemplate(body, check.user);
}
