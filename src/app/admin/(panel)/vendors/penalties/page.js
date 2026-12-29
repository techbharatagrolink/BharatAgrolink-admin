import Link from "next/link";
import { Card } from "@/components/ui/card";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { DescriptionList, LinkTabs, Notice } from "@/components/ui/page";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { QueryDrawer } from "@/components/admin/dispatch/query-drawer";
import { Step } from "@/components/admin/dispatch/step";
import { blank, Block, day, dispatchPage, FileLink, History, link, LoadError, money, one, OrderLink, Pager, pageNo, pick, recordId, SearchForm, Status, statusText, when } from "@/components/admin/dispatch/ui";
import { can, canExport } from "@/lib/auth/permissions";
import { loadDispatch } from "@/lib/services/admin/dispatch";

export const metadata = { title: "Seller Penalties" };

const PATH = "/admin/vendors/penalties";
const STATUSES = ["draft", "notice_sent", "appealed", "approved", "posted", "dismissed"];
/* Fixed penalties of the seller agreement, section 8.1 (the API sets the amount: SELLER_FAULTS in dispatch.calc.js). */
const FAULTS = [["stock_rejection", "SEL-01 Order rejected after showing stock", 50], ["seller_cancellation", "SEL-02 Order cancelled because of the seller", 100], ["packaging_damage", "SEL-13 Product damaged because of packaging", 100], ["wrong_quantity", "SEL-14 Wrong quantity dispatched", 100], ["wrong_product", "SEL-15 Wrong product dispatched", 100], ["defective_product", "SEL-16 Defective product dispatched", 500], ["expired_product", "SEL-17 Expired product dispatched", 500]];
const isFault = (violation) => FAULTS.some(([value]) => value === violation);
const VIOLATIONS = [...FAULTS.map(([value, label, amount]) => [value, `${label} (Rs ${amount} + loss)`]), ["late_dispatch", "Late dispatch"], ["unapproved_leave", "Unapproved leave"], ["alternate_plan_not_followed", "Approved alternate plan not followed"], ["other", "Other"]].map(([value, label]) => ({ value, label }));

const SLA = "The amount comes from the dispatch SLA (seller agreement, Section 7A): Rs 25 for 48 to 60 hours after the order, Rs 50 after 60 hours. One penalty per order.";
const FAULT = "Seller faults (seller agreement, Section 8.1) have a fixed penalty per order. Enter the actual loss to recover it as well. All other violations use the dispatch SLA rate of the late order.";
const loss = (p = {}) => [
  { name: "lossAmount", label: "Actual loss (Rs)", type: "number", defaultValue: p.lossAmount || "", hint: "Only for SEL penalties: courier, return, replacement or product cost. Leave empty if there is none" },
  { name: "lossNote", label: "How the loss was worked out", type: "textarea", defaultValue: p.lossNote ?? "", hint: "The seller sees this" },
];
const facts = (p = {}) => [
  { name: "breachDate", label: "Date of the breach", type: "date", required: true, defaultValue: p.breachDate ?? "" },
  { name: "description", label: "What happened", type: "textarea", required: true, defaultValue: p.description ?? "" },
  { name: "evidence", label: p.evidence?.length ? `Add evidence (${p.evidence.length} already added)` : "Evidence", type: "files", keep: p.evidence, hint: "PDF, JPG or PNG up to 10 MB each" },
];

function Detail({ p, canAdd, canApprove }) {
  const params = { id: p.id };
  return (
    <>
      <Block title="Case">
        <DescriptionList items={[
          { label: "Status", value: <Status value={p.status} /> }, { label: isFault(p.violation) ? "Amount" : "Amount (SLA rate)", value: p.lossAmount > 0 ? `${money(p.amount)} = ${money(p.amount - p.lossAmount)} penalty + ${money(p.lossAmount)} loss` : p.lateHours == null ? money(p.amount) : `${money(p.amount)} · ${p.lateHours} hours after the order` },
          { label: "Violation", value: p.violationLabel }, { label: "Date of the breach", value: p.breachDate },
          { label: "Order", value: p.orderId ? <OrderLink id={p.orderId} /> : "—" }, { label: "Agreement", value: [p.agreementClause, p.agreementVersion && `version ${p.agreementVersion}`].filter(Boolean).join(" · ") || "—" },
          { label: "What happened", value: p.description }, p.lossNote && { label: "How the loss was worked out", value: p.lossNote }, { label: "Evidence", value: p.evidence.length ? p.evidence.map((u, i) => <span key={u} className="mr-3"><FileLink href={u}>File {i + 1}</FileLink></span>) : "—" },
          { label: "Created by", value: `${p.createdBy} · ${when(p.createdAt)}` }, { label: "Notice sent", value: p.noticeSentAt ? `${when(p.noticeSentAt)}, appeal until ${when(p.appealUntil)}` : "—" },
          p.approvedAt && { label: "Approved by", value: `${p.approvedBy} · ${when(p.approvedAt)}` }, p.payoutCycle && { label: "Payout cycle", value: p.payoutCycle }, p.settlementRef && { label: "Deducted in", value: `${p.settlementRef} · ${p.postedBy}` },
        ]} />
        {p.gaps.length ? <Notice tone="warning" title="Needed before the notice can be sent" className="mt-4"><ul className="list-disc pl-5">{p.gaps.map((g) => <li key={g}>{g}</li>)}</ul></Notice> : null}
        <div className="mt-4 flex flex-wrap gap-2">
          {p.status === "draft" && canAdd ? <>
            <Step action="penalty.edit" params={params} label="Edit" title="Edit penalty case" description={isFault(p.violation) ? FAULT : SLA} done="Case saved" fields={[...facts(p), ...(isFault(p.violation) ? loss(p) : [])]} />
            <Step action="penalty.notice" params={params} variant="primary" label="Send notice" done="Notice sent to the seller" disabled={p.gaps.length > 0} description={`The seller sees a proposed penalty of ${money(p.amount)} and can appeal.`} />
          </> : null}
          {p.status === "appealed" && !p.appealDecision && canApprove ? <>
            <Step action="penalty.appeal" params={params} fixed={{ decision: "accepted" }} label="Accept appeal" done="Appeal accepted, penalty dropped" fields={[{ name: "note", label: "Reason", type: "textarea", required: true }]} />
            <Step action="penalty.appeal" params={params} fixed={{ decision: "upheld" }} label="Keep penalty" done="Penalty kept" fields={[{ name: "note", label: "Reason for the seller", type: "textarea", required: true }]} />
          </> : null}
          {(p.status === "notice_sent" || p.appealDecision === "upheld") && !["approved", "posted", "dismissed"].includes(p.status) && canApprove ? <Step action="penalty.approve" params={params} variant="primary" label="Approve penalty" done="Penalty approved" description="It then shows in the Penalty column of this payout cycle in Payout Vendor. Possible after the appeal time is over or the appeal is decided. Someone other than the person who created the case must approve." /> : null}
          {p.status === "approved" && canApprove ? <Step action="penalty.post" params={params} variant="primary" label="Record deduction" done="Deduction recorded" description="Do this after paying the seller for the cycle with the penalty taken off." fields={[{ name: "settlementRef", label: "Settlement number", required: true }]} /> : null}
          {!["posted", "dismissed"].includes(p.status) && canApprove ? <Step action="penalty.dismiss" params={params} variant="danger-outline" label="Dismiss" title="Dismiss this case" done="Case dismissed" fields={[{ name: "note", label: "Reason", type: "textarea", required: true }]} /> : null}
        </div>
      </Block>
      {p.appealedAt ? <Block title="Appeal"><DescriptionList items={[{ label: "Seller wrote", value: p.appealText }, { label: "Sent", value: when(p.appealedAt) }, { label: "Decision", value: p.appealDecision ? (p.appealDecision === "accepted" ? "Accepted, penalty dropped" : "Penalty kept") : "Waiting" }, { label: "Reason", value: p.appealDecisionNote || "—" }]} /></Block> : null}
      <Block title="History"><History rows={p.history} /></Block>
    </>
  );
}

export default async function SellerPenaltiesPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const status = pick(STATUSES, sp.status);
  const f = { q: one(sp.q).slice(0, 80), from: day(sp.from), to: day(sp.to) };
  const page = pageNo(sp.page);
  const id = recordId(sp.penalty);
  const exceptionId = recordId(sp.exception);
  const { user, denied, header } = await dispatchPage({ permission: "dispatch.penalties", title: "Seller Penalties", description: "Only for faults and delays the seller caused, with evidence, at the rates of the seller agreement. The seller gets a notice and can appeal before anything is approved." });
  if (denied) return denied;
  const canAdd = can(user, "dispatch.penalties", "add");
  const [list, detail] = await Promise.all([loadDispatch(user, "penalties", { status, ...f, page }), id ? loadDispatch(user, `penalties/${id}`) : null]);
  const params = { status, ...f, page: page > 1 ? page : "" };
  const create = exceptionId
    ? { fixed: { exceptionId: Number(exceptionId), violation: "late_dispatch" }, label: `New case for delay #${exceptionId}`, description: SLA, fields: facts() }
    : { label: "New penalty case", description: FAULT, fields: [{ name: "violation", label: "Violation", type: "select", required: true, options: VIOLATIONS.filter((v) => v.value !== "late_dispatch"), hint: "For a late dispatch, start from the delay case in Dispatch Control" }, { name: "sellerId", label: "Seller ID", required: true }, { name: "orderId", label: "Order number", required: true, hint: "One order per case" }, ...facts(), ...loss()] };
  return (
    <>
      {header(<>{canExport(user) ? <a href={link("/admin/dispatch-control/export", { kind: "penalties", status, ...f })} className="inline-flex h-9 items-center rounded-md border border-line-strong bg-surface px-3.5 text-button font-medium text-ink hover:bg-surface-muted">Export</a> : null}{canAdd ? <Step action="penalty.create" size="md" variant="primary" confirmLabel="Save draft" done="Draft saved" {...create} /> : null}</>)}
      <LinkTabs active={status || "all"} tabs={["all", ...STATUSES].map((s) => ({ value: s, label: s === "all" ? "All" : statusText(s), href: link(PATH, { status: s === "all" ? "" : s, ...f }) }))} />
      <SearchForm action={PATH} hidden={{ status }} q={f.q} placeholder="Seller or order" clearHref={link(PATH, { status })}>
        <div className="w-full sm:w-64"><DateRangePicker fromName="from" toName="to" defaultFrom={f.from} defaultTo={f.to} label="Breach date" applyLabel="Done" /></div>
      </SearchForm>
      {list.error ? <LoadError error={list.error} what="the penalty cases" /> : (
        <Card>
          <MiniTable empty={blank({ filtered: f.q || f.from || f.to, clearHref: link(PATH, { status }), title: status ? `No penalties with the status "${statusText(status)}"` : "No penalty cases yet", description: "The system never charges a seller by itself. Start from the delay case of the late order; the amount comes from the SLA.", href: "/admin/dispatch-control?tab=exceptions", linkLabel: "See delay cases" })} columns={[
            { key: "seller", label: "Seller", render: (p) => <Link className="font-medium text-brand-700 hover:underline" scroll={false} href={link(PATH, { ...params, penalty: p.id })}>{p.sellerName || p.sellerId}</Link> },
            { key: "status", label: "Status", render: (p) => <Status value={p.status} /> },
            { key: "violation", label: "Violation", render: (p) => p.violationLabel },
            { key: "order", label: "Order", render: (p) => p.orderId || "—" },
            { key: "date", label: "Breach date", render: (p) => p.breachDate },
            { key: "amount", label: "Amount", align: "right", render: (p) => money(p.amount) },
            { key: "until", label: "Appeal until", render: (p) => when(p.appealUntil) },
          ]} rows={list.data.rows} />
          <Pager data={list.data} href={(p) => link(PATH, { status, ...f, page: p })} />
        </Card>
      )}
      {detail ? <QueryDrawer params={["penalty"]} title={detail.data?.sellerName ?? "Penalty case"} description={`Penalty case #${id}`}>{detail.error ? <LoadError error={detail.error} what="this case" /> : <Detail p={detail.data} canAdd={canAdd} canApprove={can(user, "dispatch.penalties", "edit")} />}</QueryDrawer> : null}
    </>
  );
}
