import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DescriptionList, LinkTabs } from "@/components/ui/page";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { QueryDrawer } from "@/components/admin/dispatch/query-drawer";
import { SettingsButton } from "@/components/admin/dispatch/settings-dialog";
import { Step } from "@/components/admin/dispatch/step";
import { blank, Block, dispatchPage, FileLink, History, link, LoadError, one, OrderLink, Pager, pageNo, pick, recordId, SearchForm, Status, when } from "@/components/admin/dispatch/ui";
import { can, canExport } from "@/lib/auth/permissions";
import { loadDispatch } from "@/lib/services/admin/dispatch";

export const metadata = { title: "Dispatch Control" };

const PATH = "/admin/dispatch-control";
const TABS = { all: "Not dispatched", review: "To review", manifest: "Manifest due", pickup: "Waiting for pickup", breached: "Overdue", pickup_missed: "Pickup missed", self_ship: "Self-shipping", exceptions: "Delay cases" };
const STAGE = { review: "Review", manifest: "Manifest", pickup: "Pickup", self_ship: "Self-shipping" };
const EVENTS = { reviewed: "Reviewed", ready: "Ready", pickup_scheduled: "Pickup scheduled", pickup_failed: "Pickup failed", handover: "Handed over", dispatched: "Dispatched", note: "Note" };
const LEVEL_TONE = { 1: "neutral", 2: "warning", 3: "danger" };

function Due({ row }) {
  if (!row.dueAt) return <span className="text-ink-muted">—</span>;
  return <Badge tone={row.breached ? "danger" : "info"}>{row.breached ? "Overdue since " : "Due "}{when(row.dueAt)}</Badge>;
}

function CaseBlock({ e, meta, canEdit, canPenalty }) {
  const params = { id: e.id };
  const open = e.status === "open";
  return (
    <div className="mb-3 rounded-lg border border-line p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-ink">{e.typeLabel}</span>
        <Status value={e.status} />
        <Badge tone={LEVEL_TONE[e.level]}>{e.levelLabel}</Badge>
      </div>
      <DescriptionList
        items={[
          { label: "Reason", value: `${e.reasonLabel}${e.reasonConfirmed ? "" : " (not confirmed)"}` },
          { label: "Responsible", value: e.reasonConfirmed ? e.responsible : "Not decided" },
          { label: "Owner", value: e.ownerName || "No owner" },
          { label: "Was due", value: when(e.dueAt) },
          { label: "Corrective action", value: e.correctiveAction || "—" },
          { label: "Evidence", value: <FileLink href={e.evidenceUrl} /> },
          e.detail && { label: "Detail", value: e.detail },
          e.resolvedAt && { label: "Resolved", value: `${e.resolvedBy} · ${when(e.resolvedAt)}` },
        ]}
      />
      {canEdit ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Step action="exception.update" params={params} size="xs" label="Set reason and owner" done="Case updated" fields={[
            { name: "reasonCode", label: "Confirmed reason", type: "select", required: true, defaultValue: e.reasonCode, options: meta.reasons.map((r) => ({ value: r.value, label: `${r.label} (${r.responsible})` })) },
            { name: "ownerId", label: "Owner", type: "select", options: meta.staff.map((s) => ({ value: s.id, label: s.name })), defaultValue: e.ownerId ?? "" },
            { name: "correctiveAction", label: "Corrective action", type: "textarea", defaultValue: e.correctiveAction },
            { name: "evidenceUrl", label: "Evidence", type: "file", hint: "PDF, JPG or PNG up to 10 MB" },
          ]} />
          {open && e.level < 3 ? <Step action="exception.update" params={params} fixed={{ escalate: true }} size="xs" label="Escalate" done="Escalated" description={`This goes to the ${e.level === 1 ? "operations manager" : "senior management"}.`} /> : null}
          {open ? <Step action="exception.update" params={params} fixed={{ resolve: true }} size="xs" label="Resolve" done="Case resolved" description="Needs a confirmed reason, an owner and a corrective action." /> : null}
          {canPenalty && e.reasonConfirmed && e.responsible === "seller" ? <ButtonLink size="xs" href={`/admin/vendors/penalties?exception=${e.id}`}>Start penalty case</ButtonLink> : null}
        </div>
      ) : null}
    </div>
  );
}

function Parcel({ p, meta, canEdit, canPenalty }) {
  const params = { orderId: p.orderId, sellerId: p.sellerId };
  const openPickup = p.awb && !p.handedOverAt;
  return (
    <>
      <Block title="Parcel">
        <DescriptionList items={[
          { label: "Order", value: <OrderLink id={p.orderId} /> }, { label: "Products", value: p.products },
          { label: "Order status", value: p.status }, { label: "Owner", value: p.ownerName || "Not assigned" },
          { label: "Courier / AWB", value: p.awb ? `${p.courier} · ${p.awb}` : "No AWB yet" }, { label: "Payment", value: p.paymentMode || "—" },
        ]} />
        {canEdit && !p.handedOverAt ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <Step action="parcel.event" params={params} label="Record a step" done="Step recorded" fields={[
              { name: "stage", label: "What happened", type: "select", required: true, options: ["reviewed", "ready", ...(openPickup ? ["pickup_scheduled", "handover"] : []), "note"].map((v) => ({ value: v, label: EVENTS[v] })) },
              { name: "at", label: "When", type: "datetime-local", hint: "Leave empty for now" },
              { name: "note", label: "Note", type: "textarea", maxLength: 500 },
              { name: "evidenceUrl", label: "Evidence", type: "file" },
            ]} />
            {openPickup ? <Step action="parcel.event" params={params} fixed={{ stage: "pickup_failed" }} variant="danger-outline" label="Pickup failed" title="Record a failed pickup" done="Failed pickup recorded" fields={[{ name: "note", label: "What happened", type: "textarea", required: true, maxLength: 500 }, { name: "at", label: "When", type: "datetime-local", hint: "Leave empty for now" }, { name: "evidenceUrl", label: "Evidence", type: "file" }]} /> : null}
            {openPickup && !p.selfShip ? <Step action="selfShip.create" fixed={params} label="Request self-shipping" confirmLabel="Create case" done="Self-shipping case created" description="Starts a case only. The seller may ship it only after the original AWB is cancelled and a manager approves." fields={[{ name: "reason", label: "Why did the pickup fail?", type: "textarea", required: true, maxLength: 500 }, { name: "evidenceUrl", label: "Evidence of the failed pickup", type: "file", required: true }]} /> : null}
          </div>
        ) : null}
        {p.selfShip ? <p className="mt-3 text-sm">Self-shipping case <Link className="text-brand-700 hover:underline" href={`/admin/self-shipping?case=${p.selfShip.id}`}>#{p.selfShip.id}</Link> · <Status value={p.selfShip.status} /></p> : null}
      </Block>
      <Block title="Dispatch times">
        <DescriptionList items={[
          { label: "Order received", value: when(p.receivedAt) }, { label: "Assigned", value: when(p.assignedAt) },
          { label: "Reviewed", value: when(p.reviewedAt) }, { label: "Seller ready", value: when(p.readyAt) },
          { label: "Manifest created", value: when(p.manifestedAt) }, { label: "Pickup scheduled", value: when(p.pickupScheduledAt) },
          { label: "Pickup failed", value: when(p.pickupFailedAt) }, { label: "Handed to courier", value: when(p.handedOverAt) },
        ]} />
      </Block>
      {p.exceptions.length ? <Block title="Delay cases">{p.exceptions.map((e) => <CaseBlock key={e.id} e={e} meta={meta} canEdit={canEdit} canPenalty={canPenalty} />)}</Block> : null}
      <Block title="Recorded steps">
        <MiniTable empty="Nothing recorded by hand yet." columns={[{ key: "stage", label: "Step", render: (e) => EVENTS[e.stage] ?? e.stage }, { key: "at", label: "When", render: (e) => when(e.at) }, { key: "note", label: "Note", render: (e) => e.note || "—" }, { key: "file", label: "Evidence", render: (e) => <FileLink href={e.evidenceUrl} /> }, { key: "by", label: "By" }]} rows={p.events} />
      </Block>
    </>
  );
}

export default async function DispatchControlPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const tab = pick(Object.keys(TABS), sp.tab, "all");
  const q = one(sp.q).slice(0, 80);
  const page = pageNo(sp.page);
  const cases = tab === "exceptions";
  const f = { status: pick(["open", "resolved", "all"], sp.status, "open"), level: pick(["1", "2", "3"], sp.level), unowned: one(sp.unowned) === "true" ? "true" : "" };
  const parcelKey = one(sp.parcel).split("|");
  const exceptionId = recordId(sp.exception);
  const { user, denied, header } = await dispatchPage({ permission: "dispatch.control", title: "Dispatch Control", description: "Every parcel not yet with a courier, its deadline and its owner. A manifest does not count as dispatch: only a handover does." });
  if (denied) return denied;
  const canEdit = can(user, "dispatch.control", "edit");
  const canPenalty = can(user, "dispatch.penalties", "add");
  const canSettings = can(user, "dispatch.approvals", "edit");
  const wantParcel = parcelKey.length === 2 && parcelKey[0] && parcelKey[1];
  const [list, meta, parcel, exception] = await Promise.all([
    cases ? loadDispatch(user, "exceptions", { ...f, q, page }) : loadDispatch(user, "board", { tab, q, page }),
    wantParcel || exceptionId || canSettings ? loadDispatch(user, "meta") : null,
    wantParcel ? loadDispatch(user, `parcels/${encodeURIComponent(parcelKey[0])}/${encodeURIComponent(parcelKey[1])}`) : null,
    exceptionId ? loadDispatch(user, `exceptions/${exceptionId}`) : null,
  ]);
  const counts = list.data?.counts;
  const params = { tab, q, page: page > 1 ? page : "", ...(cases ? f : {}) };
  const metaData = meta?.data ?? { reasons: [], staff: [] };
  const exportHref = link(`${PATH}/export`, { kind: cases ? "exceptions" : "board", ...(cases ? f : { tab }), q });

  return (
    <>
      {header(<>{canSettings && meta?.data ? <SettingsButton settings={meta.data.settings} /> : null}{canExport(user) ? <a href={exportHref} className="inline-flex h-9 items-center rounded-md border border-line-strong bg-surface px-3.5 text-button font-medium text-ink hover:bg-surface-muted">Export</a> : null}</>)}
      <LinkTabs active={tab} tabs={Object.entries(TABS).map(([value, label]) => ({ value, label, count: counts?.[value], href: link(PATH, { tab: value }) }))} />
      <SearchForm action={PATH} hidden={{ tab }} q={q} placeholder="Order, seller, AWB or owner" clearHref={link(PATH, { tab })}>
        {cases ? (
          <>
            <select name="status" defaultValue={f.status} aria-label="Status" className="h-9 rounded-lg border border-line-strong bg-surface px-2 text-sm text-ink"><option value="open">Open</option><option value="resolved">Resolved</option><option value="all">All</option></select>
            <select name="level" defaultValue={f.level} aria-label="Level" className="h-9 rounded-lg border border-line-strong bg-surface px-2 text-sm text-ink"><option value="">Any level</option><option value="1">Executive</option><option value="2">Operations Manager</option><option value="3">Senior Management</option></select>
            <label className="flex h-9 items-center gap-2 text-sm text-ink-soft"><input type="checkbox" name="unowned" value="true" defaultChecked={f.unowned === "true"} className="size-4 accent-brand-600" /> No owner</label>
          </>
        ) : null}
      </SearchForm>
      {list.error ? (
        <LoadError error={list.error} what="dispatch control" />
      ) : (
        <Card>
          {cases ? (
            <MiniTable empty={blank({ filtered: q || f.level || f.unowned, clearHref: link(PATH, { tab }), title: f.status === "resolved" ? "No closed delay cases yet" : "No delay cases", description: "A case opens by itself when an order misses its review, manifest or pickup deadline. Checked every 10 minutes.", href: link(PATH, { tab: "all" }), linkLabel: "See all parcels" })} columns={[
              { key: "order", label: "Order", render: (e) => <Link className="font-medium text-brand-700 hover:underline" scroll={false} href={link(PATH, { ...params, exception: e.id })}>{e.orderId}</Link> },
              { key: "type", label: "Delay", render: (e) => e.typeLabel },
              { key: "status", label: "Status", render: (e) => <Status value={e.status} /> },
              { key: "seller", label: "Seller", render: (e) => e.sellerName },
              { key: "reason", label: "Reason", render: (e) => <span>{e.reasonLabel}{e.reasonConfirmed ? "" : <span className="text-ink-muted"> (not confirmed)</span>}</span> },
              { key: "owner", label: "Owner", render: (e) => e.ownerName || <Badge tone="danger">No owner</Badge> },
              { key: "level", label: "Level", render: (e) => <Badge tone={LEVEL_TONE[e.level]}>{e.levelLabel}</Badge> },
              { key: "since", label: "Found", render: (e) => when(e.detectedAt) },
            ]} rows={list.data.rows} />
          ) : (
            <MiniTable empty={blank({ filtered: q, clearHref: link(PATH, { tab }), ...(tab === "all" ? { title: "No parcels waiting for dispatch", description: "Orders of the last 45 days that are not yet with a courier show here by themselves.", href: "/admin/orders", linkLabel: "Open Manage Orders" } : { title: `No parcels under "${TABS[tab]}"`, description: "Parcels move here by themselves when they reach this step.", href: link(PATH, { tab: "all" }), linkLabel: "See all parcels" }) })} columns={[
              { key: "order", label: "Order", render: (r) => <Link className="font-medium text-brand-700 hover:underline" scroll={false} href={link(PATH, { ...params, parcel: r.key })}>{r.orderId}</Link> },
              { key: "seller", label: "Seller", render: (r) => r.sellerName },
              { key: "stage", label: "Waiting for", render: (r) => STAGE[r.current] ?? "—" },
              { key: "due", label: "Deadline", render: (r) => <Due row={r} /> },
              { key: "age", label: "Age", render: (r) => (r.ageHours < 48 ? `${r.ageHours} h` : `${Math.floor(r.ageHours / 24)} days`) },
              { key: "owner", label: "Owner", render: (r) => r.exception?.ownerName || r.ownerName || <Badge tone="danger">No owner</Badge> },
              { key: "awb", label: "AWB", render: (r) => r.awb || "—" },
              { key: "case", label: "Case", render: (r) => (r.selfShip ? <Status value={r.selfShip.status} /> : r.exception ? <Badge tone={LEVEL_TONE[r.exception.level]}>{r.exception.levelLabel}</Badge> : "—") },
            ]} rows={list.data.rows.map((r) => ({ ...r, id: r.key }))} />
          )}
          <Pager data={list.data} href={(p) => link(PATH, { ...params, page: p })} />
        </Card>
      )}
      {parcel ? (
        <QueryDrawer params={["parcel"]} title={parcelKey[0]} description={parcel.data?.sellerName} width="max-w-3xl">
          {parcel.error ? <LoadError error={parcel.error} what="this parcel" /> : <><Parcel p={parcel.data} meta={metaData} canEdit={canEdit} canPenalty={canPenalty} /><Block title="History"><History rows={parcel.data.history} /></Block></>}
        </QueryDrawer>
      ) : exception ? (
        <QueryDrawer params={["exception"]} title={exception.data?.orderId ?? "Delay case"} description={exception.data?.sellerName}>
          {exception.error ? <LoadError error={exception.error} what="this case" /> : (
            <>
              <CaseBlock e={exception.data} meta={metaData} canEdit={canEdit} canPenalty={canPenalty} />
              <Link className="text-sm text-brand-700 hover:underline" href={link(PATH, { tab, parcel: `${exception.data.orderId}|${exception.data.sellerId}` })}>Open the parcel</Link>
              <Block title="History"><History rows={exception.data.history} /></Block>
            </>
          )}
        </QueryDrawer>
      ) : null}
    </>
  );
}
