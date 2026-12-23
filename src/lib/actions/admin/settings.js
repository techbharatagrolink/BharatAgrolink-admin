"use server";

import { revalidatePath } from "next/cache";
import { getCurrentAdmin } from "@/lib/auth/session";
import { saveSettings, SETTINGS_SECTIONS, updateExpenseCap } from "@/lib/services/admin/settings";
import { createRole, updateRolePermissions } from "@/lib/services/admin/roles";

const expired = { ok: false, message: "Your session has expired. Please log in again." };
const str = (v) => (typeof v === "string" ? v : v == null ? "" : String(v));

const SECTION_PATHS = { system: "/admin/settings", mobile: "/admin/settings/mobile-app", minimums: "/admin/shipping/minimums", smtp: "/admin/settings/smtp", sms: "/admin/settings/sms" };

export async function saveSettingsAction(section, values, reason) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  const def = SETTINGS_SECTIONS[str(section)];
  if (!def) return { ok: false, message: "Unknown settings section." };
  const clean = Object.fromEntries(def.fields.map((f) => [f.name, str(values?.[f.name])]));
  const result = await saveSettings(str(section), clean, str(reason), user);
  if (result.ok) revalidatePath(SECTION_PATHS[section]);
  return result;
}

export async function updateExpenseCapAction(id, cap, reason) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  const result = await updateExpenseCap(str(id), str(cap), str(reason), user);
  if (result.ok) {
    revalidatePath("/admin/finance/expense-limits");
    revalidatePath("/admin/finance");
  }
  return result;
}

export async function updateRolePermissionsAction(id, permissions, reason) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  const clean = {};
  if (permissions && typeof permissions === "object") {
    for (const [key, actions] of Object.entries(permissions).slice(0, 500)) {
      if (Array.isArray(actions)) clean[str(key)] = actions.slice(0, 4).map(str);
    }
  }
  const result = await updateRolePermissions(str(id), clean, str(reason), user);
  if (result.ok) revalidatePath(`/admin/roles/${id}`);
  return result;
}

export async function createRoleAction(title, copyFrom) {
  const user = await getCurrentAdmin();
  if (!user) return expired;
  if (!user.role?.superAdmin) return { ok: false, message: "Only a super admin can add a role." };
  const name = str(title).trim();
  if (!name) return { ok: false, message: "Enter a role name." };
  if (name.length > 150) return { ok: false, message: "The role name can be at most 150 characters." };
  const from = str(copyFrom).trim();
  if (from && !/^\d{1,10}$/.test(from)) return { ok: false, message: "Pick a valid role to copy from." };
  const result = await createRole({ title: name, copyFrom: from }, user);
  if (result.ok) revalidatePath("/admin/roles");
  return result;
}
