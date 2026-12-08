import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { CORPORATE_SITE_PAGE, CORPORATE_SITE_URL, getCorporateImages, getCorporatePage } from "@/lib/services/admin/corporate-site";
import { PageHeader } from "@/components/ui/page";
import { ApiUnavailable, PermissionDenied } from "@/components/ui/states";
import { CorporatePageEditor } from "@/components/admin/cms/corporate-page-editor";
import { CorporateTabs } from "@/components/admin/cms/corporate-tabs";

export const metadata = { title: "Corporate Website · Edit page" };

const TITLE = "Corporate Website";

/** Corporate Website > Page content > one page (Our Business, Digital Ecosystem). */
export default async function CorporatePageEditPage({ params }) {
  const { key } = await params;
  const { user, allowed } = await checkPermission(CORPORATE_SITE_PAGE);
  if (!allowed)
    return (
      <>
        <PageHeader title={TITLE} />
        <PermissionDenied module="the corporate website" />
      </>
    );

  const [data, images] = await Promise.all([getCorporatePage(key, user), getCorporateImages(user)]);
  // Untouched original cards show the site's built-in photo for their image slot (or its replacement from the Images tab).
  const slotPreview = Object.fromEntries((images.slots ?? []).map((s) => [s.key, s.image || (s.defaultPath ? `${CORPORATE_SITE_URL}${s.defaultPath}` : "")]));

  return (
    <>
      <PageHeader
        title={data.page ? `${TITLE} · ${data.page.label}` : TITLE}
        description="Edit the texts, add, remove or reorder cards, and change card photos. Save the page to publish; the corporate website shows the changes within a minute."
      />
      <CorporateTabs active="pages" />
      <Link href="/admin/cms/corporate-site/pages" className="mb-4 inline-flex items-center gap-1 text-small text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> All pages
      </Link>
      {data.error ? (
        <ApiUnavailable error={data.error} what="this corporate website page" />
      ) : (
        <CorporatePageEditor
          key={data.page.updatedAt || "original"}
          page={data.page}
          slotPreview={slotPreview}
          siteUrl={CORPORATE_SITE_URL}
          canEdit={can(user, CORPORATE_SITE_PAGE, "edit")}
          canReset={can(user, CORPORATE_SITE_PAGE, "delete")}
        />
      )}
    </>
  );
}
