import Link from "next/link";
import { Card } from "@/components/ui/card";
import { LinkTabs } from "@/components/ui/page";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { CaseDetail } from "@/components/admin/dispatch/case-detail";
import { QueryDrawer } from "@/components/admin/dispatch/query-drawer";
import { blank, dispatchPage, link, LoadError, money, one, Pager, pageNo, pick, recordId, SearchForm, Status, when } from "@/components/admin/dispatch/ui";
import { can } from "@/lib/auth/permissions";
import { loadDispatch } from "@/lib/services/admin/dispatch";

export const metadata = { title: "Self-Shipping" };

const PATH = "/admin/self-shipping";
const TABS = { open: "All open", requested: "New", cancel_pending: "Cancelling original", ready_for_approval: "To approve", approved: "Waiting for proof", shipped: "Tracking to verify", verified: "Verified", closed: "Closed", rejected: "Rejected" };

export default async function SelfShippingPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const status = pick(Object.keys(TABS), sp.status, "open");
  const q = one(sp.q).slice(0, 80);
  const page = pageNo(sp.page);
  const caseId = recordId(sp.case);
  const { user, denied, header } = await dispatchPage({ permission: "dispatch.selfShip", title: "Self-Shipping", description: "When a pickup fails: cancel the original AWB, get approval, then the seller ships with another courier. Cases start from Dispatch Control." });
  if (denied) return denied;
  const [list, detail] = await Promise.all([loadDispatch(user, "self-shipping", { status, q, page }), caseId ? loadDispatch(user, `self-shipping/${caseId}`) : null]);
  const params = { status, q, page: page > 1 ? page : "" };
  return (
    <>
      {header()}
      <LinkTabs active={status} tabs={Object.entries(TABS).map(([value, label]) => ({ value, label, href: link(PATH, { status: value }) }))} />
      <SearchForm action={PATH} hidden={{ status }} q={q} placeholder="Order, AWB or seller" clearHref={link(PATH, { status })} />
      {list.error ? <LoadError error={list.error} what="the self-shipping cases" /> : (
        <Card>
          <MiniTable empty={blank({ filtered: q, clearHref: link(PATH, { status }), title: status === "open" ? "No open self-shipping cases" : "No cases with this status", description: "To start one, open the parcel with the failed pickup in Dispatch Control and click \"Request self-shipping\".", href: "/admin/dispatch-control?tab=pickup_missed", linkLabel: "See failed pickups" })} columns={[
            { key: "order", label: "Order", render: (c) => <Link className="font-medium text-brand-700 hover:underline" scroll={false} href={link(PATH, { ...params, case: c.id })}>{c.orderId}</Link> },
            { key: "status", label: "Status", render: (c) => <Status value={c.status} /> },
            { key: "seller", label: "Seller", render: (c) => c.sellerName },
            { key: "old", label: "Original AWB", render: (c) => c.originalAwb },
            { key: "new", label: "New AWB", render: (c) => c.newAwb || "—" },
            { key: "cod", label: "To collect", align: "right", render: (c) => (c.amountToCollect > 0 ? money(c.amountToCollect) : "—") },
            { key: "cap", label: "Limit", align: "right", render: (c) => money(c.approvedCap) },
            { key: "decide", label: "Decide by", render: (c) => (c.decideBy ? <span className={c.decisionState ? "font-medium text-danger-ink" : undefined}>{when(c.decideBy)}{c.decisionState === "passed" ? " · late" : ""}</span> : "—") },
            { key: "created", label: "Created", render: (c) => when(c.createdAt) },
          ]} rows={list.data.rows} />
          <Pager data={list.data} href={(p) => link(PATH, { status, q, page: p })} />
        </Card>
      )}
      {detail ? (
        <QueryDrawer params={["case"]} title={detail.data?.orderId ?? "Self-shipping case"} description={detail.data ? `${detail.data.sellerName} · case #${caseId}` : undefined} width="max-w-3xl">
          {detail.error ? <LoadError error={detail.error} what="this case" /> : <CaseDetail c={detail.data} canEdit={can(user, "dispatch.selfShip", "edit")} canApprove={can(user, "dispatch.approvals", "edit")} canFinance={can(user, "dispatch.recon", "edit")} />}
        </QueryDrawer>
      ) : null}
    </>
  );
}
