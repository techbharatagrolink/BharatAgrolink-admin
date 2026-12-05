import { checkPermission } from "@/lib/auth/session";
import { canExport } from "@/lib/auth/permissions";
import { getOpsSlaItems } from "@/lib/services/admin/ops-sla";
import { SlaRecords } from "@/components/admin/ops-sla/sla-records";
import { PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";

export const metadata = { title: "Operations Dashboard · records" };

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const istDate = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);
const one = (params, key) => (Array.isArray(params?.[key]) ? params[key][0] : params?.[key]);

/** ?from&to, default the last 30 days (as on the dashboard). */
function range(params) {
  const from = YMD.test(one(params, "from") ?? "") ? one(params, "from") : istDate(new Date(Date.now() - 29 * 86400000));
  const to = YMD.test(one(params, "to") ?? "") ? one(params, "to") : istDate(new Date());
  return { from: from <= to ? from : to, to };
}

/** The orders behind one card of the Operations Dashboard: ?kind=stage|kpi&id&from&to[&person][&show]. */
export default async function OpsSlaRecordsPage({ searchParams }) {
  const { user, allowed } = await checkPermission("operations.team");
  if (!allowed) return (<><PageHeader title="Operations Dashboard" /><PermissionDenied module="the operations team" /></>);
  const params = await searchParams;
  const { from, to } = range(params);
  const person = /^[\w-]{1,40}$/.test(String(one(params, "person") ?? "")) ? String(one(params, "person")) : "";
  const days = String(one(params, "days") ?? "");
  const { data, error } = await getOpsSlaItems(user, { kind: String(one(params, "kind") ?? ""), id: String(one(params, "id") ?? ""), from, to, person });
  const query = { from, to, ...(days ? { days } : {}), ...(person ? { person } : {}) };
  return <SlaRecords data={data} error={error} basePath="/admin/operations/team" query={query} show={String(one(params, "show") ?? "")} allowExport={canExport(user)} />;
}
