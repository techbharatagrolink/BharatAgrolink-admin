import { getResource } from "@/lib/content/admin/resources";
import { checkPermission } from "@/lib/auth/session";
import { ResourcePage } from "@/components/admin/resource/resource-page";
import { OrdersSummaryCards } from "@/components/admin/orders/orders-summary-cards";

export const dynamic = "force-dynamic";

export function generateMetadata() {
  return { title: getResource("orders").title };
}

/** Manage Orders: the orders resource list with the live summary cards above the table. */
export default async function ManageOrdersPage({ searchParams }) {
  const { user, allowed } = await checkPermission(getResource("orders").permission, "view");
  return (
    <ResourcePage resourceKey="orders" pathname="/admin/orders" searchParams={await searchParams}>
      {allowed ? <OrdersSummaryCards user={user} /> : null}
    </ResourcePage>
  );
}
