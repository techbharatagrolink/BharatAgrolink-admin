"use server";

import { revalidatePath } from "next/cache";
import { assertPermission, getCurrentAdmin } from "@/lib/auth/session";
import { writeDispatch } from "@/lib/services/admin/dispatch";

/*
 * Every write of the dispatch control screens. The list below is the only thing the browser can ask for: action name ->
 * permission, API path. The API checks the permission, the fields and the step order again.
 */
const seg = (v) => encodeURIComponent(String(v ?? ""));
const ACTIONS = {
  "leave.create": ["dispatch.leaves", "add", () => "leaves"],
  "leave.order": ["dispatch.leaves", "edit", (p) => `leaves/${seg(p.id)}/orders/${seg(p.orderId)}`],
  "leave.decide": ["dispatch.approvals", "edit", (p) => `leaves/${seg(p.id)}/decision`],
  "leave.reactivate": ["dispatch.leaves", "edit", (p) => `leaves/${seg(p.id)}/reactivate`],
  "leave.cancel": ["dispatch.leaves", "edit", (p) => `leaves/${seg(p.id)}/cancel`],
  "parcel.event": ["dispatch.control", "edit", (p) => `parcels/${seg(p.orderId)}/${seg(p.sellerId)}/events`],
  "exception.update": ["dispatch.control", "edit", (p) => `exceptions/${seg(p.id)}`, "PATCH"],
  "selfShip.create": ["dispatch.control", "edit", () => "self-shipping"],
  "selfShip.notHandedOver": ["dispatch.selfShip", "edit", (p) => `self-shipping/${seg(p.id)}/not-handed-over`],
  "selfShip.cancelOriginal": ["dispatch.selfShip", "edit", (p) => `self-shipping/${seg(p.id)}/cancel-original`],
  "selfShip.confirmCancelled": ["dispatch.selfShip", "edit", (p) => `self-shipping/${seg(p.id)}/confirm-cancelled`],
  "selfShip.decide": ["dispatch.approvals", "edit", (p) => `self-shipping/${seg(p.id)}/decision`],
  "selfShip.proof": ["dispatch.selfShip", "edit", (p) => `self-shipping/${seg(p.id)}/proof`],
  "selfShip.verify": ["dispatch.selfShip", "edit", (p) => `self-shipping/${seg(p.id)}/verify-tracking`],
  "selfShip.notified": ["dispatch.selfShip", "edit", (p) => `self-shipping/${seg(p.id)}/customer-notified`],
  "recon.sync": ["dispatch.recon", "edit", (p) => `reconciliation/${seg(p.id)}/sync-wallet`],
  "recon.ledger": ["dispatch.recon", "edit", (p) => `reconciliation/${seg(p.id)}/ledger`],
  "recon.refund": ["dispatch.recon", "edit", (p) => `reconciliation/${seg(p.id)}/refund`],
  "recon.reimbursement": ["dispatch.recon", "edit", (p) => `reconciliation/${seg(p.id)}/reimbursement`],
  "recon.close": ["dispatch.recon", "edit", (p) => `reconciliation/${seg(p.id)}/close`],
  "penalty.create": ["dispatch.penalties", "add", () => "penalties"],
  "penalty.edit": ["dispatch.penalties", "add", (p) => `penalties/${seg(p.id)}`, "PUT"],
  "penalty.notice": ["dispatch.penalties", "add", (p) => `penalties/${seg(p.id)}/notice`],
  "penalty.appeal": ["dispatch.penalties", "edit", (p) => `penalties/${seg(p.id)}/appeal`],
  "penalty.approve": ["dispatch.penalties", "edit", (p) => `penalties/${seg(p.id)}/approve`],
  "penalty.post": ["dispatch.penalties", "edit", (p) => `penalties/${seg(p.id)}/post`],
  "penalty.dismiss": ["dispatch.penalties", "edit", (p) => `penalties/${seg(p.id)}/dismiss`],
  "settings.save": ["dispatch.approvals", "edit", () => "settings", "PUT"],
};

export async function dispatchAction(name, params = {}, body = {}) {
  const spec = Object.hasOwn(ACTIONS, name) ? ACTIONS[name] : null;
  if (!spec) return { ok: false, message: "Unknown action." };
  const [permission, action, path, method = "POST"] = spec;
  const gate = await assertPermission(permission, action);
  if (!gate.ok) return { ok: false, message: gate.message };
  const result = await writeDispatch(gate.user, path(params), { method, body });
  if (result.ok) revalidatePath("/admin", "layout");
  return result.ok ? { ok: true, message: result.data?.message, accepted: result.data?.accepted } : result;
}

/** Uploads one file (PDF, JPG, PNG up to 10 MB) and returns its link. */
export async function uploadDispatchFile(formData) {
  const user = await getCurrentAdmin();
  if (!user) return { ok: false, message: "Your session has expired. Please log in again." };
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) return { ok: false, message: "Choose a file." };
  const out = new FormData();
  out.append("file", file, file.name);
  const result = await writeDispatch(user, "files", { formData: out });
  return result.ok ? { ok: true, url: result.data.url } : result;
}
