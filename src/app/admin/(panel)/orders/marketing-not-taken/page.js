import { checkPermission } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { ServicesNotTakenView } from "@/components/admin/products/services-not-taken";

export const metadata = { title: "Marketing Not Taken" };
export const dynamic = "force-dynamic";

/** Opened from the "Marketing Not Taken" card on Manage Orders: active products without a marketing service. */
export default async function Page({ searchParams }) {
  // Same grant as the Live summary cards that link here (operations roles + super admin).
  const { user, allowed } = await checkPermission("orders.summary", "view");
  if (!allowed) {
    return (
      <>
        <PageHeader title="Marketing Not Taken" />
        <PermissionDenied module="Marketing Not Taken" />
      </>
    );
  }
  return (
    <>
      <PageHeader title="Marketing Not Taken" description="Active products whose seller has not taken a marketing service yet: who to pitch it to." />
      <ServicesNotTakenView user={user} category="marketing" serviceName="a marketing service" baseHref="/admin/orders/marketing-not-taken" params={await searchParams} />
    </>
  );
}
