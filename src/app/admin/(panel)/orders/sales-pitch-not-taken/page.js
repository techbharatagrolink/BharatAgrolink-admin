import { checkPermission } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { ServicesNotTakenView } from "@/components/admin/products/services-not-taken";

export const metadata = { title: "Sales Pitch Not Taken" };
export const dynamic = "force-dynamic";

/** Opened from the "Sales Pitch Not Taken" card on Manage Orders: active products without the sales pitch service. */
export default async function Page({ searchParams }) {
  // Same grant as the Live summary cards that link here (operations roles + super admin).
  const { user, allowed } = await checkPermission("orders.summary", "view");
  if (!allowed) {
    return (
      <>
        <PageHeader title="Sales Pitch Not Taken" />
        <PermissionDenied module="Sales Pitch Not Taken" />
      </>
    );
  }
  return (
    <>
      <PageHeader title="Sales Pitch Not Taken" description="Active products whose seller has not taken the sales pitch service yet: who to pitch it to." />
      <ServicesNotTakenView user={user} category="sales" serviceName="the sales pitch service" baseHref="/admin/orders/sales-pitch-not-taken" params={await searchParams} />
    </>
  );
}
