import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { CORPORATE_SITE_PAGE, CORPORATE_SITE_URL as SITE_URL, getCorporateImages } from "@/lib/services/admin/corporate-site";
import { PageHeader } from "@/components/ui/page";
import { ApiUnavailable, PermissionDenied } from "@/components/ui/states";
import { CorporateImages } from "@/components/admin/cms/corporate-images";
import { CorporateTabs } from "@/components/admin/cms/corporate-tabs";

export const metadata = { title: "Corporate Website" };

const TITLE = "Corporate Website";
const DESCRIPTION =
  "Banners and photos of the Bharat Agrolink corporate website. Upload a photo to replace one; Reset goes back to the site's built-in photo. Changes show on the site within a minute.";

export default async function CorporateSitePage() {
  const { user, allowed } = await checkPermission(CORPORATE_SITE_PAGE);
  if (!allowed)
    return (
      <>
        <PageHeader title={TITLE} />
        <PermissionDenied module="the corporate website" />
      </>
    );

  const data = await getCorporateImages(user);
  return (
    <>
      <PageHeader title={TITLE} description={DESCRIPTION} />
      <CorporateTabs active="images" />
      {data.error ? (
        <ApiUnavailable error={data.error} what="the corporate website images" />
      ) : (
        <CorporateImages
          slots={data.slots}
          siteUrl={SITE_URL}
          perms={{ edit: can(user, CORPORATE_SITE_PAGE, "edit"), reset: can(user, CORPORATE_SITE_PAGE, "delete") }}
        />
      )}
    </>
  );
}
