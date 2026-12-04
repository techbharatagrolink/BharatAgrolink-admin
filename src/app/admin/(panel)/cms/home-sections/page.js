import { ResourcePage } from "@/components/admin/resource/resource-page";
import { LinkTabs, PageHeader } from "@/components/ui/page";
import { ApiUnavailable, PermissionDenied } from "@/components/ui/states";
import { requireAdmin } from "@/lib/auth/session";
import { canPage } from "@/lib/auth/permissions";
import { getHeroBoard, getHomeCopy, getHomeEditor } from "@/lib/services/admin/home-editor";
import { HeroOrder } from "@/components/admin/cms/hero-order";
import { HomeMarqueeCard } from "@/components/admin/cms/home-marquee-card";
import { SectionOrder } from "@/components/admin/cms/section-order";
import { HomePageText } from "@/components/admin/cms/home-page-text";

const PAGE = "newhomepage_website.php";

const TABS = [
  { value: "sections", label: "Sections", key: "cms.homeSections" },
  { value: "banners", label: "Banners", key: "cms.homeBanners" },
  { value: "items", label: "Section items", key: "cms.homeSectionItems" },
  { value: "text", label: "Page text" },
];

export const metadata = { title: "Home Banner" };

function tabHref(value) {
  return value === "sections" ? "/admin/cms/home-sections" : `/admin/cms/home-sections?tab=${value}`;
}

function tabs(active) {
  return <LinkTabs tabs={TABS.map((tab) => ({ value: tab.value, label: tab.label, href: tabHref(tab.value) }))} active={active} />;
}

/** newhomepage_website.php: section order, banners, product rows, page text and footer. */
export default async function HomeSectionsPage({ searchParams }) {
  const params = await searchParams;
  const requested = typeof params.tab === "string" ? params.tab : "";
  const current = TABS.find((tab) => tab.value === requested) ?? TABS[0];

  if (current.value === "text") {
    const user = await requireAdmin();
    if (!canPage(user, PAGE, "view")) {
      return (
        <>
          <PageHeader title="Homepage text" />
          {tabs(current.value)}
          <PermissionDenied module="homepage sections" />
        </>
      );
    }
    const result = await getHomeCopy(user);
    if (!result.ok) {
      return (
        <>
          <PageHeader title="Homepage text" description="Page title, meta tags, marquee, top bar, description and footer." />
          {tabs(current.value)}
          <ApiUnavailable error={result} what="the homepage text" />
        </>
      );
    }
    return (
      <>
        <PageHeader title="Homepage text" description="Page title, meta tags, marquee, top bar notification, homepage description and footer links." />
        {tabs(current.value)}
        <HomePageText settings={result.data.settings} content={result.data.content} footer={result.data.footer} canEdit={canPage(user, PAGE, "edit")} />
      </>
    );
  }

  let move = null;
  if (current.value === "banners" || current.value === "sections") {
    const user = await requireAdmin();
    if (canPage(user, PAGE, "view")) {
      const canEdit = canPage(user, PAGE, "edit");
      if (current.value === "banners") {
        const [board, copy] = await Promise.all([getHeroBoard(user), getHomeCopy(user)]);
        if (board.ok || copy.ok) {
          move = (
            <>
              {board.ok && <HeroOrder items={board.data} canEdit={canEdit} />}
              {copy.ok && (
                <HomeMarqueeCard
                  marquee={copy.data?.settings?.marquee || ""}
                  enabled={copy.data?.settings?.marqueeEnabled !== false}
                  canEdit={canEdit}
                  className="mb-4"
                />
              )}
            </>
          );
        }
      } else {
        const editor = await getHomeEditor(user);
        const sections = editor.ok && Array.isArray(editor.data?.sections) ? editor.data.sections : null;
        if (sections) move = <SectionOrder items={sections} canEdit={canEdit} />;
      }
    }
  }

  return (
    <ResourcePage resourceKey={current.key} pathname="/admin/cms/home-sections" searchParams={params}>
      {tabs(current.value)}
      {move}
    </ResourcePage>
  );
}
