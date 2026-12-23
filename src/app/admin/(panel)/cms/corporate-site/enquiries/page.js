import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { CORPORATE_SITE_PAGE, getCorporateEnquiries } from "@/lib/services/admin/corporate-site";
import { PageHeader } from "@/components/ui/page";
import { ApiUnavailable, PermissionDenied } from "@/components/ui/states";
import { CorporateEnquiries } from "@/components/admin/cms/corporate-enquiries";
import { CorporateTabs } from "@/components/admin/cms/corporate-tabs";

export const metadata = { title: "Corporate Website · Enquiries" };

const TITLE = "Corporate Website";
const pick = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");

export default async function CorporateEnquiriesPage({ searchParams }) {
  const { user, allowed } = await checkPermission(CORPORATE_SITE_PAGE);
  if (!allowed)
    return (
      <>
        <PageHeader title={TITLE} />
        <PermissionDenied module="the corporate website" />
      </>
    );

  const sp = await searchParams;
  const filters = { status: pick(sp?.status, 20), type: pick(sp?.type, 30), q: pick(sp?.q, 100), page: Number(sp?.page) || 1, limit: 25 };
  const data = await getCorporateEnquiries(user, filters);
  return (
    <>
      <PageHeader
        title={TITLE}
        description="Messages sent from the Contact Us form of the corporate website. Each one is also emailed to the inbox set on the Contact info tab; reply from there or call the person back, then mark it done here."
      />
      <CorporateTabs active="enquiries" newEnquiries={data.counts?.new} />
      {data.error ? (
        <ApiUnavailable error={data.error} what="the corporate website enquiries" />
      ) : (
        <CorporateEnquiries data={data} filters={filters} canEdit={can(user, CORPORATE_SITE_PAGE, "edit")} />
      )}
    </>
  );
}
