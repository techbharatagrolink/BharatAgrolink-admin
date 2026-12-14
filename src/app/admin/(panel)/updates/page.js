import { requireAdmin } from "@/lib/auth/session";
import { listReleaseNotes } from "@/lib/services/admin/release-notes";
import { PageHeader } from "@/components/ui/page";
import { ErrorState } from "@/components/ui/states";
import { ReleaseNotesView } from "@/components/admin/release-notes/release-notes-view";

export const metadata = { title: "Marketplace & App Updates" };

const pick = (v, allowed) => (allowed.includes(v) ? v : undefined);

/** What changed on the marketplace website and the mobile app: Big changes as cards, small ones listed per day. */
export default async function UpdatesPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const user = await requireAdmin();
  const params = {
    platform: pick(sp.platform, ["website", "app"]),
    size: pick(sp.size, ["big", "small"]),
    status: pick(sp.status, ["draft", "published", "hidden", "all"]),
    q: typeof sp.q === "string" ? sp.q.slice(0, 80) : undefined,
  };
  let data = null;
  try {
    data = await listReleaseNotes(user, params);
  } catch {
    data = null;
  }
  return (
    <>
      <PageHeader title="Marketplace & App Updates" description="Every change that went live on the website and the mobile app. Big changes get their own card; small ones (a date format, a label, a fix) are listed under each day." />
      {data ? <ReleaseNotesView data={data} params={params} /> : <ErrorState description="Could not load the updates. Restart the API if it was just updated." />}
    </>
  );
}
