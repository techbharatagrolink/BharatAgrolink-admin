import { BookOpenText, FileText, ListChecks, MessageSquareCode, Rocket, Sparkles } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { getDevContext, listReleaseDocs, listReleaseNotes } from "@/lib/services/admin/release-notes";
import { LinkTabs, PageHeader, StatCard, StatGrid } from "@/components/ui/page";
import { ErrorState } from "@/components/ui/states";
import { ChangeAudit } from "@/components/admin/release-notes/change-audit";
import { DocsList, updatesHref } from "@/components/admin/release-notes/docs-list";
import { MarkSeen } from "@/components/admin/release-notes/mark-seen";
import { PromptsView } from "@/components/admin/release-notes/prompts-view";

export const metadata = { title: "Marketplace, App & Seller Updates" };

const pick = (v, allowed) => (allowed.includes(v) ? v : undefined);
const text = (v, max = 80) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? "") ? v : undefined);

/**
 * What went live on the marketplace website, the mobile app and the seller panel:
 *   Release notes  one document per platform per day, written automatically
 *   Feature docs   documentation of a whole module, built by a super admin from picked changes
 *   Change audit   every change, big or small, as a table (export to CSV)
 *   Prompts        ready-made prompts for future work, written from the changes of a date range (default today)
 */

/** The date in India `daysAgo` days back, as YYYY-MM-DD. */
const istDay = (daysAgo = 0) => new Date(Date.now() - daysAgo * 864e5).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const PROMPT_PAGES = 4; // 4 × 50 changes; a longer range shows a notice

/** Every change of the range (newest first), up to PROMPT_PAGES pages of the audit. */
async function promptRows(user, apiParams) {
  const first = await listReleaseNotes(user, { ...apiParams, page: 1 });
  if (!first) return null;
  const pages = Math.min(PROMPT_PAGES, Math.ceil(first.total / first.pageSize));
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => listReleaseNotes(user, { ...apiParams, page: i + 2 })));
  return { ...first, rows: [first, ...rest].flatMap((d) => d?.rows ?? []) };
}
export default async function UpdatesPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const user = await requireAdmin();
  const view = pick(sp.view, ["features", "audit", "prompts"]) ?? "releases";
  const base = { view: view === "releases" ? undefined : view };
  const today = istDay();
  let from = date(sp.from) ?? today;
  let to = date(sp.to) ?? from;
  if (to < from) [from, to] = [to, from];
  const params =
    view === "prompts"
      ? { ...base, platform: pick(sp.platform, ["website", "app", "seller"]), from, to }
      : view === "audit"
      ? { ...base, platform: pick(sp.platform, ["website", "app", "seller"]), type: pick(sp.type, ["feature", "fix", "improvement", "design", "performance", "internal"]), size: pick(sp.size, ["big", "small"]), status: pick(sp.status, ["hidden", "all"]), q: text(sp.q), from: date(sp.from), to: date(sp.to), page: Number(sp.page) > 1 ? Number(sp.page) : undefined }
      : { ...base, platform: pick(sp.platform, ["website", "app", "seller", "multi"]), status: pick(sp.status, ["hidden"]), q: text(sp.q), page: Number(sp.page) > 1 ? Number(sp.page) : undefined };

  let audit = null;
  let docs = null;
  let devContext = null;
  const contextPlatform = pick(sp.platform, ["website", "app", "seller"]) ?? "website";
  try {
    const { view: _v, ...apiParams } = params;
    [audit, docs, devContext] = await Promise.all([
      view === "prompts" ? promptRows(user, apiParams) : listReleaseNotes(user, view === "audit" ? apiParams : { page: 1 }),
      view === "audit" || view === "prompts" ? null : listReleaseDocs(user, { ...apiParams, kind: view === "features" ? "feature" : "release" }),
      view === "prompts" ? getDevContext(user, contextPlatform).catch(() => null) : null,
    ]);
  } catch {
    audit = null;
  }

  const t = audit?.totals ?? {};
  return (
    <>
      <MarkSeen />
      <PageHeader
        title="Marketplace, App & Seller Updates"
        description="What went live on the website, the mobile app and the seller panel: a release note for every day, documentation for big modules, an audit of every change, however small, and ready-made prompts for the next piece of work."
      />
      {!audit ? (
        <ErrorState description="Could not load the updates. Restart the API if it was just updated." />
      ) : (
        <div className="space-y-4">
          <StatGrid>
            <StatCard label="Changes live, last 7 days" value={t.week ?? 0} icon={Rocket} tone="brand" />
            <StatCard label="New features" value={t.feature ?? 0} icon={Sparkles} tone="success" href={updatesHref({ view: "audit", type: "feature" })} />
            <StatCard label="All changes on record" value={t.all ?? 0} icon={ListChecks} tone="info" href={updatesHref({ view: "audit" })} />
          </StatGrid>
          <LinkTabs
            active={view}
            tabs={[
              { value: "releases", label: "Release notes", icon: FileText, href: "/admin/updates" },
              { value: "features", label: "Feature docs", icon: BookOpenText, href: "/admin/updates?view=features" },
              { value: "audit", label: "Change audit", icon: ListChecks, href: "/admin/updates?view=audit", count: t.all },
              { value: "prompts", label: "Prompts", icon: MessageSquareCode, href: "/admin/updates?view=prompts" },
            ]}
          />
          {view === "prompts" ? (
            <PromptsView rows={audit.rows} params={params} from={from} to={to} today={today} weekAgo={istDay(6)} total={audit.total} truncated={audit.total > audit.rows.length} initialContext={devContext} isSuperAdmin={Boolean(audit.editor)} />
          ) : view === "audit" ? <ChangeAudit data={audit} params={params} /> : docs ? <DocsList data={docs} params={params} kind={view === "features" ? "feature" : "release"} /> : <ErrorState description="Could not load the documents." />}
        </div>
      )}
    </>
  );
}
