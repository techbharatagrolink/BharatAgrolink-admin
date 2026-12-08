import { getResource } from "@/lib/content/admin/resources";
import { checkPermission } from "@/lib/auth/session";
import { canExport, canUseMyOrders } from "@/lib/auth/permissions";
import { getMyOrdersSlaItems } from "@/lib/services/admin/ops-sla";
import { SlaRecords } from "@/components/admin/ops-sla/sla-records";
import { PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";

export const metadata = { title: "My Orders · records" };

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const istDate = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);
const one = (params, key) => (Array.isArray(params?.[key]) ? params[key][0] : params?.[key]);

/** ?from&to, default the last 30 days (as on the dashboard). */
function range(params) {
  const from = YMD.test(one(params, "from") ?? "") ? one(params, "from") : istDate(new Date(Date.now() - 29 * 86400000));
  const to = YMD.test(one(params, "to") ?? "") ? one(params, "to") : istDate(new Date());
  return { from: from <= to ? from : to, to };
}

/** The orders behind one card of my SLA board on My Orders: ?kind=stage|kpi&id&from&to[&show]. */
export default async function MyOrdersSlaRecordsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(getResource("orders.mine").permission, "view");
  if (!allowed || !canUseMyOrders(user)) return (<><PageHeader title="My Orders" /><PermissionDenied module="My Orders" /></>);
  const params = await searchParams;
  const { from, to } = range(params);
  const as = user?.role?.superAdmin && /^\d{1,10}$/.test(String(one(params, "as") ?? "")) ? String(one(params, "as")) : "";
  const { data, error } = await getMyOrdersSlaItems(user, { kind: String(one(params, "kind") ?? ""), id: String(one(params, "id") ?? ""), from, to, as });
  return <SlaRecords data={data} error={error} basePath="/admin/my-orders" query={{ from, to, ...(as ? { as } : {}) }} show={String(one(params, "show") ?? "")} person allowExport={canExport(user)} />;
}
