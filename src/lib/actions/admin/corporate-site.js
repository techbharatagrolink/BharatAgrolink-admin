"use server";

import { revalidatePath } from "next/cache";
import { getCurrentAdmin } from "@/lib/auth/session";
import { canPage } from "@/lib/auth/permissions";
import {
  CORPORATE_SITE_PAGE,
  resetCorporateImage,
  resetCorporatePage,
  saveCorporateImage,
  saveCorporateInfo,
  saveCorporatePage,
  updateCorporateEnquiry,
  uploadCorporateCardImage,
} from "@/lib/services/admin/corporate-site";

const PATH = "/admin/cms/corporate-site";
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE = 15 * 1024 * 1024;
const str = (value, max) => (typeof value === "string" ? value.slice(0, max) : "");

async function gate(action) {
  const user = await getCurrentAdmin();
  if (!user) return { ok: false, message: "Your session has expired. Please log in again." };
  if (!canPage(user, CORPORATE_SITE_PAGE, action)) return { ok: false, message: "You do not have permission to perform this action." };
  return { ok: true, user };
}

function done(result) {
  if (result?.ok) revalidatePath(PATH);
  return result;
}

export async function saveCorporateImageAction(formData) {
  const gateResult = await gate("edit");
  if (!gateResult.ok) return gateResult;
  const key = str(formData.get("key"), 40);
  const body = new FormData();
  body.set("alt", str(formData.get("alt"), 200));
  body.set("focus", str(formData.get("focus"), 20));
  const file = formData.get("image");
  if (file && typeof file === "object" && file.size) {
    if (!IMAGE_TYPES.includes(file.type)) return { ok: false, message: "Only JPG, PNG or WebP images are allowed." };
    if (file.size > MAX_IMAGE) return { ok: false, message: "The image must be 15 MB or smaller." };
    body.append("image", file, file.name || "image");
  }
  return done(await saveCorporateImage(key, body, gateResult.user));
}

export async function resetCorporateImageAction(key) {
  const gateResult = await gate("delete");
  if (!gateResult.ok) return gateResult;
  return done(await resetCorporateImage(str(key, 40), gateResult.user));
}

export async function saveCorporateInfoAction(info) {
  const gateResult = await gate("edit");
  if (!gateResult.ok) return gateResult;
  const result = await saveCorporateInfo(info, gateResult.user);
  if (result?.ok) revalidatePath(`${PATH}/contact`);
  return result;
}

export async function updateCorporateEnquiryAction(id, { status, note }) {
  const gateResult = await gate("edit");
  if (!gateResult.ok) return gateResult;
  const body = {};
  if (["new", "in_progress", "closed"].includes(status)) body.status = status;
  if (typeof note === "string") body.note = note.slice(0, 1000);
  const result = await updateCorporateEnquiry(id, body, gateResult.user);
  if (result?.ok) revalidatePath(`${PATH}/enquiries`);
  return result;
}

const PAGE_KEY = /^[a-z][a-z0-9-]{0,39}$/;

export async function saveCorporatePageAction(key, content) {
  const gateResult = await gate("edit");
  if (!gateResult.ok) return gateResult;
  if (!PAGE_KEY.test(String(key))) return { ok: false, message: "Unknown page." };
  const result = await saveCorporatePage(key, content, gateResult.user);
  if (result?.ok) revalidatePath(`${PATH}/pages`, "layout");
  return result;
}

export async function resetCorporatePageAction(key) {
  const gateResult = await gate("delete");
  if (!gateResult.ok) return gateResult;
  if (!PAGE_KEY.test(String(key))) return { ok: false, message: "Unknown page." };
  const result = await resetCorporatePage(key, gateResult.user);
  if (result?.ok) revalidatePath(`${PATH}/pages`, "layout");
  return result;
}

export async function uploadCorporateCardImageAction(formData) {
  const gateResult = await gate("edit");
  if (!gateResult.ok) return gateResult;
  const file = formData.get("image");
  if (!file || typeof file !== "object" || !file.size) return { ok: false, message: "Choose an image to upload." };
  if (!IMAGE_TYPES.includes(file.type)) return { ok: false, message: "Only JPG, PNG or WebP images are allowed." };
  if (file.size > MAX_IMAGE) return { ok: false, message: "The image must be 15 MB or smaller." };
  const body = new FormData();
  body.append("image", file, file.name || "image");
  return uploadCorporateCardImage(body, gateResult.user);
}
