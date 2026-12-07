import { headers } from "next/headers";
import { toClientUser } from "@/lib/auth/permissions";
import { requireAdmin } from "@/lib/auth/session";
import { getNavBadges, getNotifications } from "@/lib/services/admin/shell";
import { getAdminMenu } from "@/lib/services/admin/menu";
import { AdminShell } from "@/components/admin/shell/admin-shell";

// `modal`: the @modal slot, where "Add / Create" pages open as pop-ups (see app/admin/(panel)/@modal).
export default async function AdminPanelLayout({ children, modal }) {
  const user = await requireAdmin();
  // Inside a pop-up frame (a page opened from a record or a form, see link-viewer.jsx) the sidebar, top bar and
  // notifications are not shown, so their API calls are skipped: the page opens faster.
  const embedded = (await headers()).get("sec-fetch-dest") === "iframe";
  if (embedded) {
    return (
      <AdminShell user={toClientUser(user)} navigation={[]} badges={{}} notifications={[]}>
        {children}
        {modal}
      </AdminShell>
    );
  }
  // Badge counts once: the notifications are built from the same counts (they were fetched twice before).
  const [menu, badges] = await Promise.all([getAdminMenu(user), getNavBadges(user)]);
  const notifications = await getNotifications(user, badges);

  return (
    <AdminShell user={toClientUser(user)} navigation={menu} badges={badges} notifications={notifications}>
      {children}
      {modal}
    </AdminShell>
  );
}
