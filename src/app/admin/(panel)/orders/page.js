import { getResource } from "@/lib/content/admin/resources";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { ResourcePage } from "@/components/admin/resource/resource-page";
import { OrdersSummaryCards } from "@/components/admin/orders/orders-summary-cards";

export const dynamic = "force-dynamic";

export function generateMetadata() {
  return { title: getResource("orders").title };
}

/** Manage Orders: the orders resource list; the live summary cards above it only for roles granted "orders.summary". */
export default async function ManageOrdersPage({ searchParams }) {
  const { user, allowed } = await checkPermission(getResource("orders").permission, "view");
  return (
    <ResourcePage resourceKey="orders" pathname="/admin/orders" searchParams={await searchParams}>
      {allowed && can(user, "orders.summary") ? <OrdersSummaryCards user={user} /> : null}
    </ResourcePage>
  );
}
