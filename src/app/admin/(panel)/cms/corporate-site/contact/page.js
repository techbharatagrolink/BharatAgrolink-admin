import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { CORPORATE_SITE_PAGE, getCorporateInfo } from "@/lib/services/admin/corporate-site";
import { PageHeader } from "@/components/ui/page";
import { ApiUnavailable, PermissionDenied } from "@/components/ui/states";
import { CorporateInfoForm } from "@/components/admin/cms/corporate-info-form";
import { CorporateTabs } from "@/components/admin/cms/corporate-tabs";

export const metadata = { title: "Corporate Website · Contact info" };

const TITLE = "Corporate Website";

export default async function CorporateContactPage() {
  const { user, allowed } = await checkPermission(CORPORATE_SITE_PAGE);
  if (!allowed)
    return (
      <>
        <PageHeader title={TITLE} />
        <PermissionDenied module="the corporate website" />
      </>
    );

  const data = await getCorporateInfo(user);
  return (
    <>
      <PageHeader
        title={TITLE}
        description="Email, phone numbers, office address, hours, map and social links shown on the corporate website (Contact Us page and footer). Changes show on the site within a minute."
      />
      <CorporateTabs active="contact" />
      {data.error ? (
        <ApiUnavailable error={data.error} what="the corporate website contact information" />
      ) : (
        <CorporateInfoForm info={data.info} canEdit={can(user, CORPORATE_SITE_PAGE, "edit")} />
      )}
    </>
  );
}
