import { getResource } from "@/lib/content/admin/resources";
import { checkPermission } from "@/lib/auth/session";
import Link from "next/link";
import { can, isOpsPerson } from "@/lib/auth/permissions";
import { PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { ResourcePage } from "@/components/admin/resource/resource-page";
import { OrdersSummaryCards } from "@/components/admin/orders/orders-summary-cards";

export const dynamic = "force-dynamic";

export function generateMetadata() {
  return { title: getResource("orders").title };
}

/** Manage Orders: the orders resource list; the live summary cards above it only for roles granted "orders.summary". */
export default async function ManageOrdersPage({ searchParams }) {
  const { user, allowed } = await checkPermission(getResource("orders").permission, "view");
  // Operations people work only on their own orders, from My Orders.
  if (isOpsPerson(user)) {
    return (
      <>
        <PageHeader title={getResource("orders").title} />
        <PermissionDenied module="Manage Orders" />
        <p className="mt-3 text-center text-sm text-ink-muted">
          Your orders are on <Link href="/admin/my-orders" className="font-medium text-brand-700 hover:underline">My Orders</Link>.
        </p>
      </>
    );
  }
  return (
    <ResourcePage resourceKey="orders" pathname="/admin/orders" searchParams={await searchParams}>
      {allowed && can(user, "orders.summary") ? <OrdersSummaryCards user={user} /> : null}
    </ResourcePage>
  );
}
