import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DescriptionList, LinkTabs, Notice } from "@/components/ui/page";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { QueryDrawer } from "@/components/admin/dispatch/query-drawer";
import { Step } from "@/components/admin/dispatch/step";
import { blank, Block, dispatchPage, FileLink, History, istToday, link, LoadError, one, OrderLink, Pager, pageNo, pick, recordId, SearchForm, Status, when } from "@/components/admin/dispatch/ui";
import { can } from "@/lib/auth/permissions";
import { loadDispatch } from "@/lib/services/admin/dispatch";

export const metadata = { title: "Leave Requests" };

const PATH = "/admin/vendors/leave-requests";
const TABS = {
  pending: ["Pending", { status: "pending" }],
  on_hold: ["On hold", { status: "on_hold" }],
  upcoming: ["Upcoming", { phase: "upcoming" }],
  on_leave: ["On leave now", { phase: "on_leave" }],
  awaiting_reactivation: ["Waiting to reactivate", { phase: "awaiting_reactivation" }],
  all: ["All requests", {}],
  calendar: ["Calendar", null],
};
const remarks = { name: "remarks", label: "Remarks for the seller", type: "textarea" };

const createFields = [
  { name: "sellerId", label: "Seller ID", required: true, hint: "The seller's unique ID, as shown on the seller page." },
  { name: "startAt", label: "Leave starts", type: "datetime-local", required: true },
  { name: "endAt", label: "Leave ends", type: "datetime-local", required: true },
  { name: "reason", label: "Reason", type: "textarea", required: true, maxLength: 500 },
  { name: "emergency", label: "Emergency (less than the normal notice)", type: "checkbox" },
  { name: "contact", label: "Contact number", required: true, placeholder: "10-digit mobile" },
  { name: "alternateContact", label: "Alternate contact" },
  { name: "clearancePlan", label: "Plan for pending orders", type: "textarea", required: true },
  { name: "attachments", label: "Attachments", type: "files", hint: "PDF, JPG or PNG, up to 10 MB each" },
  { name: "declaration", label: "The seller confirmed that pending orders will be cleared before leave or follow an approved plan", type: "checkbox", required: true },
];

async function Calendar({ user, month }) {
  const [y, m] = month.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const iso = (d) => `${month}-${String(d).padStart(2, "0")}`;
  const { data, error } = await loadDispatch(user, "leaves", { from: iso(1), to: iso(days), pageSize: 500 });
  if (error) return <LoadError error={error} what="the leave calendar" />;
  const rows = data.rows.filter((r) => ["pending", "on_hold", "approved", "completed"].includes(r.status));
  const ist = (v) => new Date(Date.parse(v) + 5.5 * 3600e3).toISOString().slice(0, 10);
  const shift = (n) => new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
  const blanks = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center justify-between text-sm">
        <Link className="text-brand-700 hover:underline" href={link(PATH, { tab: "calendar", month: shift(-1) })}>Previous month</Link>
        <h2 className="font-semibold text-ink">{new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })}</h2>
        <Link className="text-brand-700 hover:underline" href={link(PATH, { tab: "calendar", month: shift(1) })}>Next month</Link>
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[44rem] grid-cols-7 gap-px overflow-hidden rounded-lg border border-line bg-line text-xs">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="bg-surface-muted px-2 py-1.5 font-semibold text-ink-soft">{d}</div>)}
          {Array.from({ length: blanks }, (_, i) => <div key={`b${i}`} className="bg-surface-muted" />)}
          {Array.from({ length: days }, (_, i) => iso(i + 1)).map((d, i) => (
            <div key={d} className="min-h-24 bg-surface p-1.5">
              <p className="mb-1 text-ink-muted">{i + 1}</p>
              {rows.filter((r) => ist(r.startAt) <= d && (r.reactivatedAt ? ist(r.reactivatedAt) : ist(r.endAt)) >= d).map((r) => (
                <Link key={r.id} href={link(PATH, { tab: "calendar", month, leave: r.id })} scroll={false} className="mb-1 block">
                  <Badge tone={r.status === "approved" ? "danger" : r.status === "completed" ? "neutral" : "warning"}>{r.sellerName || r.sellerId}</Badge>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-3 text-xs text-ink-muted">Red: approved leave. Yellow: waiting for a decision. Grey: finished.</p>
    </Card>
  );
}

function Detail({ leave: r, canEdit, canDecide }) {
  const params = { id: r.id };
  const open = ["pending", "on_hold"].includes(r.status);
  const started = ["on_leave", "awaiting_reactivation"].includes(r.phase);
  return (
    <>
      <Block title="Request">
        <DescriptionList
          items={[
            { label: "Status", value: <Status value={r.phase} /> },
            { label: "Type", value: r.emergency ? <Badge tone="danger">Emergency</Badge> : "Planned" },
            { label: "Starts", value: when(r.startAt) },
            { label: "Ends", value: when(r.endAt) },
            { label: "Contact", value: r.contact },
            { label: "Alternate contact", value: r.alternateContact || "—" },
            { label: "Reason", value: r.reason },
            { label: "Plan for pending orders", value: r.clearancePlan },
            { label: "Requested by", value: `${r.requestedBy || r.sellerName} (${r.requestedVia === "admin" ? "staff" : "seller"})` },
            { label: "Attachments", value: r.attachments.length ? r.attachments.map((u, i) => <span key={u} className="mr-3"><FileLink href={u}>File {i + 1}</FileLink></span>) : "—" },
            r.decisionAt && { label: "Decision", value: `${r.reviewer} · ${when(r.decisionAt)}${r.overrideUsed ? " · emergency override" : ""}` },
            r.remarks && { label: "Remarks", value: r.remarks },
          ]}
        />
        <div className="mt-4 flex flex-wrap gap-2">
          {open && canDecide ? (
            <>
              <Step action="leave.decide" params={params} fixed={{ decision: "approved" }} variant="primary" label="Approve" title="Approve leave" done="Leave approved" disabled={r.pendingCount > 0} description={r.pendingCount ? undefined : "New orders stop for this seller when the leave starts. Other sellers of the same products are not affected."} fields={[remarks]} />
              {r.pendingCount > 0 ? <Step action="leave.decide" params={params} fixed={{ decision: "approved", override: true }} variant="danger-outline" label="Emergency override" confirmLabel="Approve anyway" title={`Approve with ${r.pendingCount} order(s) not cleared`} done="Leave approved with override" fields={[{ ...remarks, label: "Why is the override needed?", required: true }]} /> : null}
              {r.status === "pending" ? <Step action="leave.decide" params={params} fixed={{ decision: "on_hold" }} label="Hold" title="Put on hold" done="Request put on hold" fields={[{ ...remarks, required: true }]} /> : null}
              <Step action="leave.decide" params={params} fixed={{ decision: "rejected" }} variant="danger-outline" label="Reject" title="Reject leave" done="Leave rejected" fields={[{ ...remarks, required: true }]} />
            </>
          ) : null}
          {started && canEdit ? (
            <Step action="leave.reactivate" params={params} variant="primary" label="Reactivate seller" done="Seller is active again" description="New orders start again at once." fields={[{ name: "stockConfirmed", label: "Stock is checked and correct", type: "checkbox", required: true }, { name: "availabilityConfirmed", label: "The seller is available to pack and hand over", type: "checkbox", required: true }]} />
          ) : null}
          {(open || r.phase === "upcoming") && canEdit ? <Step action="leave.cancel" params={params} variant="danger-outline" label="Cancel request" done="Leave cancelled" /> : null}
        </div>
      </Block>
      <Block title={`Orders to clear (${r.pendingCount} pending)`}>
        {r.pendingCount > 0 && open ? <Notice tone="warning" className="mb-3">Approval waits until each order is handed over or has an approved alternate plan.</Notice> : null}
        <MiniTable
          empty="No open orders."
          columns={[
            { key: "orderId", label: "Order", render: (o) => <OrderLink id={o.orderId} /> },
            { key: "status", label: "Clearance", render: (o) => <Status value={o.clearance} /> },
            { key: "packed", label: "Packed", render: (o) => (o.packed ? "Yes" : o.orderStatus ? "No" : "—") },
            { key: "awb", label: "Manifest / AWB", render: (o) => o.awb || "Not created" },
            { key: "pickup", label: "Pickup", render: (o) => when(o.pickupScheduledAt) },
            { key: "note", label: "Plan", render: (o) => (o.note ? `${o.note} (${o.verifiedBy})` : "—") },
            {
              key: "act", label: "", export: false,
              render: (o) =>
                canEdit && ["pending", "alternate_plan"].includes(o.clearance) && (open || r.status === "approved") ? (
                  <Step action="leave.order" params={{ id: r.id, orderId: o.orderId }} fixed={{ clearance: "alternate_plan" }} size="xs" label={o.clearance === "pending" ? "Add plan" : "Change plan"} title={`Alternate plan for ${o.orderId}`} done="Plan saved" fields={[{ name: "note", label: "How will this order be dispatched?", type: "textarea", required: true, defaultValue: o.note, maxLength: 500 }]} />
                ) : null,
            },
          ]}
          rows={r.orders.map((o) => ({ ...o, id: o.orderId }))}
        />
      </Block>
      <Block title="Availability history">
        <MiniTable empty="No events yet." columns={[{ key: "event", label: "Event", render: (e) => e.event.replaceAll("_", " ") }, { key: "detail", label: "Detail", render: (e) => e.detail || "—" }, { key: "by", label: "By" }, { key: "at", label: "When", render: (e) => when(e.at) }]} rows={r.availability.map((e, i) => ({ ...e, id: i }))} />
      </Block>
      <Block title="History"><History rows={r.history} /></Block>
    </>
  );
}

export default async function LeaveRequestsPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const tab = pick(Object.keys(TABS), sp.tab, "pending");
  const q = one(sp.q).slice(0, 80);
  const page = pageNo(sp.page);
  const leaveId = recordId(sp.leave);
  const month = /^20\d{2}-(0[1-9]|1[0-2])$/.test(one(sp.month)) ? one(sp.month) : istToday().slice(0, 7);
  const { user, denied, header } = await dispatchPage({ permission: "dispatch.leaves", title: "Leave Requests", description: "Check a seller's pending orders, decide the leave, and bring the seller back after it. New orders stop only while an approved leave is running." });
  if (denied) return denied;
  const canEdit = can(user, "dispatch.leaves", "edit");
  const calendar = tab === "calendar";
  const [list, detail] = await Promise.all([
    calendar ? null : loadDispatch(user, "leaves", { ...TABS[tab][1], q, page }),
    leaveId ? loadDispatch(user, `leaves/${leaveId}`) : null,
  ]);
  const params = { tab, q, page: page > 1 ? page : "" };

  return (
    <>
      {header(can(user, "dispatch.leaves", "add") ? <Step action="leave.create" variant="primary" size="md" label="Request for a seller" title="Leave request for a seller" confirmLabel="Send request" done="Leave request created" fields={createFields} /> : null)}
      <LinkTabs active={tab} tabs={Object.entries(TABS).map(([value, [label]]) => ({ value, label, href: link(PATH, { tab: value }) }))} />
      {calendar ? (
        <Calendar user={user} month={month} />
      ) : (
        <>
          <SearchForm action={PATH} hidden={{ tab }} q={q} placeholder="Seller name or ID" clearHref={link(PATH, { tab })} />
          {list.error ? (
            <LoadError error={list.error} what="the leave requests" />
          ) : (
            <Card>
              <MiniTable
                empty={blank({ filtered: q, clearHref: link(PATH, { tab }), title: `No leave requests under "${TABS[tab][0]}"`, description: "Sellers send requests from Leave & Dispatch in their panel. You can also add one with \"Request for a seller\"." })}
                columns={[
                  { key: "seller", label: "Seller", render: (r) => <Link href={link(PATH, { ...params, leave: r.id })} scroll={false} className="font-medium text-brand-700 hover:underline">{r.sellerName || r.sellerId}</Link> },
                  { key: "status", label: "Status", render: (r) => <Status value={r.phase} /> },
                  { key: "type", label: "Type", render: (r) => (r.emergency ? <Badge tone="danger">Emergency</Badge> : "Planned") },
                  { key: "from", label: "Starts", render: (r) => when(r.startAt) },
                  { key: "to", label: "Ends", render: (r) => when(r.endAt) },
                  { key: "pending", label: "Orders not cleared", align: "right", render: (r) => r.pendingCount },
                  { key: "reason", label: "Reason" },
                  { key: "created", label: "Requested", render: (r) => when(r.createdAt) },
                ]}
                rows={list.data.rows}
              />
              <Pager data={list.data} href={(p) => link(PATH, { tab, q, page: p })} />
            </Card>
          )}
        </>
      )}
      {detail ? (
        <QueryDrawer params={["leave"]} title={detail.data ? detail.data.sellerName || detail.data.sellerId : "Leave request"} description={`Leave request #${leaveId}`} width="max-w-3xl">
          {detail.error ? <LoadError error={detail.error} what="this leave request" /> : <Detail leave={detail.data} canEdit={canEdit} canDecide={can(user, "dispatch.approvals", "edit")} />}
        </QueryDrawer>
      ) : null}
    </>
  );
}
