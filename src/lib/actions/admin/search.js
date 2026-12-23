"use server";

import { getCurrentAdmin } from "@/lib/auth/session";
import { globalSearch } from "@/lib/services/admin/search";

/** Live results of the top-bar search box (orders, leads, customers…), the same as the /admin/search page. */
export async function globalSearchAction(q) {
  const user = await getCurrentAdmin();
  if (!user) return { ok: false, message: "Your session has expired. Please log in again." };
  try {
    return { ok: true, ...(await globalSearch(typeof q === "string" ? q : "", user)) };
  } catch (error) {
    if (error?.status === 401) return { ok: false, message: "Your session has expired. Please log in again." };
    return { ok: false, message: error?.message ? `Search failed: ${error.message}` : "Search failed. Try again." };
  }
}
