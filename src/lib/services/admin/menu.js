import "server-only";
import { api } from "@/lib/api";
import { adminKey, swr } from "@/lib/server-cache";
import { buildSidebar, menuOnlyNavigation } from "@/lib/content/admin/sidebar";
import { filterNavigation } from "@/lib/auth/permissions";
import { navigation } from "@/lib/content/admin/navigation";

// Help (User Manual, Help & Guide) is open to every admin and is not an admin_menus row, so it is added
// to the end of every sidebar here (unless Menu Master already has it).
const HELP_SECTION = navigation.find((section) => section.section === "Help");
const pathOf = (href) => String(href ?? "").split(/[?#]/)[0];
function withHelp(sections) {
  if (!HELP_SECTION) return sections;
  const hrefs = new Set(sections.flatMap((s) => s.items.flatMap((item) => (item.children ?? [item]).map((leaf) => pathOf(leaf.href)))));
  const missing = HELP_SECTION.items.filter((item) => !hrefs.has(pathOf(item.href)));
  return missing.length ? [...sections, { ...HELP_SECTION, key: "menu-help", items: missing }] : sections;
}

/**
 * The admin's sidebar from admin_menus (GET /admin/auth/menu), so Menu Master
 * and role changes apply without a deploy. If the menu cannot be loaded the
 * static navigation.js sidebar (its admin_menus pages only), filtered by the
 * same permissions, is used.
 */
export async function getAdminMenu(user) {
  try {
    // cached 2 minutes per admin and role (served at once while it reloads): the same on every page
    const items = await swr(`menu:${adminKey(user)}`, { ttlMs: 120_000, maxStaleMs: 30 * 60_000 }, async () => {
      const { data } = await api("admin/auth/menu", { token: user.token });
      return Array.isArray(data?.items) ? data.items : [];
    });
    return withHelp(buildSidebar(items));
  } catch (error) {
    console.error(`[admin menu] using the static sidebar: ${error?.message ?? error}`);
    return withHelp(filterNavigation(menuOnlyNavigation(), user));
  }
}
