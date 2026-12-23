import Form from "next/form";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { getResource } from "@/lib/content/admin/resources";
import { checkPermission } from "@/lib/auth/session";
import { ResourcePage } from "@/components/admin/resource/resource-page";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { can, canUseMyOrders, isOpsPerson } from "@/lib/auth/permissions";
import { OrdersSummaryCards } from "@/components/admin/orders/orders-summary-cards";
import { getMyOrdersInfo, getMyOrdersPeople } from "@/lib/services/admin/my-orders";
import { Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { getMyOrdersSla } from "@/lib/services/admin/ops-sla";
import { OpsSlaBoard } from "@/components/admin/ops-sla/ops-sla-board";
import { ScrollToTable } from "@/components/admin/orders/scroll-to-table";

export const dynamic = "force-dynamic";

export function generateMetadata() {
  return { title: getResource("orders.mine").title };
}

const assignLink = <Link href="/admin/operations/team/assignments" className="font-medium text-brand-700 hover:underline">Order Assignment</Link>;
const setupLink = <Link href="/admin/operations/team/setup" className="font-medium text-brand-700 hover:underline">Operations Setup</Link>;

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const istDate = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);
const one = (params, key) => (Array.isArray(params?.[key]) ? params[key][0] : params?.[key]);

/** The table's date filter also sets the cards' period; default the last 30 days. */
function cardRange(params) {
  const from = YMD.test(one(params, "from") ?? "") ? one(params, "from") : istDate(new Date(Date.now() - 29 * 86400000));
  const to = YMD.test(one(params, "to") ?? "") ? one(params, "to") : istDate(new Date());
  return { from: from <= to ? from : to, to };
}

/** My Orders: my SLA cards and alerts, then Manage Orders limited to the orders assigned to me. */
export default async function MyOrdersPage({ searchParams }) {
  const params = await searchParams;
  const { user, allowed: granted } = await checkPermission(getResource("orders.mine").permission, "view");
  // My Orders is for operations people (their own orders) and the super admin only.
  if (!canUseMyOrders(user)) return (<><PageHeader title={getResource("orders.mine").title} /><PermissionDenied module="My Orders (operations team only)" /></>);
  const allowed = granted;
  // Super admin: ?as=<admin id> shows that ops person's My Orders (list, cards and records).
  const superAdmin = Boolean(user?.role?.superAdmin);
  // With no ?as, a super admin (who has no orders of their own) sees the first active ops person.
  const people = allowed && superAdmin ? await getMyOrdersPeople(user) : [];
  const picked = superAdmin && /^\d{1,10}$/.test(String(one(params, "as") ?? "")) ? String(one(params, "as")) : "";
  const as = picked || (superAdmin ? (people.find((p) => p.active)?.id ?? "") : "");
  const listParams = as ? { ...params, as } : params;
  const [info, sla] = allowed ? await Promise.all([getMyOrdersInfo(user, as), getMyOrdersSla(user, { ...cardRange(params), as })]) : [null, null];
  const viewing = as ? people.find((p) => p.id === as) ?? null : null;
  const viewName = viewing?.name ?? (as ? "this person" : "");
  const query = Object.fromEntries(Object.entries(listParams ?? {}).filter(([k, v]) => k !== "alert" && k !== "page" && typeof v === "string"));
  return (
    <ResourcePage resourceKey="orders.mine" pathname="/admin/my-orders" searchParams={listParams}>
      {superAdmin ? (
        <Form action="/admin/my-orders" className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-line bg-surface p-3">
          <div className="min-w-0 space-y-1.5 sm:w-72">
            <label htmlFor="my-orders-as" className="block text-small font-medium text-ink-soft">
              View My Orders of
            </label>
            <Select
              id="my-orders-as"
              name="as"
              defaultValue={as}
              options={[...people.map((p) => ({ value: p.id, label: `${p.name}${p.active ? "" : " (inactive)"}` }))]}
            />
          </div>
          <Button type="submit" variant="primary">Show</Button>
          <p className="w-full text-xs text-ink-muted">Super admin: see exactly what each ops person sees: their orders, cards, tasks and alerts.</p>
        </Form>
      ) : null}
      {superAdmin && !people.length ? (
        <Notice tone="info">No one is set up as an ops person yet. A login with an operations role is added automatically within 10 minutes.</Notice>
      ) : null}
      {superAdmin && !as ? null : info && !info.linked ? (
        <Notice tone="info">
          Your login is not an operations agent, so no orders are assigned to you. Everyone&apos;s orders are on {assignLink}; agents are added in {setupLink}.
        </Notice>
      ) : null}
      {info?.linked && !info.receivesNewOrders ? (
        <Notice tone="warning">{as ? `${viewName} is inactive` : "You are inactive"} in {setupLink}, so new orders are not assigned{as ? "" : " to you"}. Earlier orders are below; open ones move to an active person automatically.</Notice>
      ) : null}
      {info?.linked && sla?.data ? (
        <details open className="group mb-5 rounded-xl border border-line bg-surface-muted/40 p-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold text-ink">
            <span>
              {as ? `${viewName}: SLA & alerts` : "My SLA & alerts"} · {sla.data.period.from} – {sla.data.period.to}
              <span className="ml-2 text-xs font-normal text-ink-muted">({sla.data.alerts.filter((a) => a.severity === "breached").length} past SLA now)</span>
            </span>
            <ChevronDown className="size-4 transition group-open:rotate-180" aria-hidden />
          </summary>
          <div className="mt-4">
            <OpsSlaBoard
              data={sla.data}
              basePath="/admin/my-orders"
              query={query}
              activeAlert={String(one(params, "alert") ?? "")}
              compact
              owner={as ? viewName : ""}
              // The Manage Orders live summary (company-wide counts), just above "orders to process".
              afterHeadline={isOpsPerson(user) || can(user, "orders.summary") ? <OrdersSummaryCards user={user} ordersPath="/admin/my-orders" /> : null}
            />
          </div>
        </details>
      ) : null}
      {info?.linked && sla?.error ? <Notice tone="warning">Your SLA cards could not be loaded: {sla.error}</Notice> : null}
      {/* The orders table below is what ops use most: open the page scrolled to it. */}
      {allowed ? <ScrollToTable /> : null}
    </ResourcePage>
  );
}
