import { DescriptionList, Notice } from "@/components/ui/page";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { Step } from "@/components/admin/dispatch/step";
import { Block, FileLink, History, money, OrderLink, Status, when } from "@/components/admin/dispatch/ui";

/** One self-shipping case: shipment steps (logistics, manager) and both money streams (finance). Used by Self-Shipping and Shipping Reconciliation. */
const ENTRY = { wallet_debit: "Courier charge (wallet)", wallet_refund: "Courier refund (wallet)", reimbursement_paid: "Paid to seller", adjustment: "Adjustment" };
const note = { name: "note", label: "Note", type: "textarea", maxLength: 500 };

function NextStep({ c, canEdit, canApprove }) {
  const params = { id: c.id };
  const before = ["requested", "cancel_pending", "ready_for_approval"].includes(c.status);
  const reject = canApprove && (before || c.status === "approved") ? <Step key="reject" action="selfShip.decide" params={params} fixed={{ decision: "rejected" }} variant="danger-outline" label="Reject" title="Reject self-shipping" done="Case rejected" fields={[{ ...note, label: "Why is it rejected?", required: true }]} /> : null;
  const steps = [];
  if (before && canEdit) {
    if (!c.notHandedOverAt) steps.push(<Step key="nho" action="selfShip.notHandedOver" params={params} label="Parcel is with the seller" title="Confirm the parcel was not handed over" done="Confirmed" description="Check with the seller and the courier that nobody collected this parcel." />);
    if (!c.cancelConfirmedAt) {
      steps.push(<Step key="cancel" action="selfShip.cancelOriginal" params={params} variant="danger-outline" label="Cancel original AWB" done="Cancellation sent" description={`Asks the courier to cancel AWB ${c.originalAwb}. This cannot be undone.`} />);
      steps.push(<Step key="confirm" action="selfShip.confirmCancelled" params={params} label="Check cancellation" done="Cancellation confirmed" description="Asks the courier if the original AWB is cancelled." />);
      if (canApprove) steps.push(<Step key="manual" action="selfShip.confirmCancelled" params={params} fixed={{ manual: true }} label="Confirm by hand" done="Cancellation confirmed" description="Only when the courier's system cannot be reached. An AWB the courier still shows as active is not accepted." fields={[{ ...note, label: "How was the cancellation confirmed?", required: true }]} />);
    }
  }
  if (c.status === "ready_for_approval" && canApprove) {
    const cod = c.amountToCollect > 0;
    steps.push(
      <Step key="approve" action="selfShip.decide" params={params} fixed={{ decision: "approved", ...(cod ? { collectAmount: c.amountToCollect } : {}) }} variant="primary" label="Approve" title="Approve self-shipping" done="Self-shipping approved"
        description={cod ? `This order collects ${money(c.amountToCollect)} on delivery. The money must be collected once and paid to Bharat Agrolink.` : undefined}
        fields={[
          { name: "courier", label: "Approved courier", required: true }, { name: "cap", label: "Highest cost allowed (Rs)", type: "number", required: true },
          ...(cod ? [{ name: "codArrangement", label: "How is the money collected and paid to us?", type: "textarea", required: true, maxLength: 500 }, { name: "codConfirmed", label: `${money(c.amountToCollect)} is collected once and paid to Bharat Agrolink`, type: "checkbox", required: true }] : []), note,
        ]} />,
    );
  }
  if (c.status === "approved" && canEdit) steps.push(<Step key="proof" action="selfShip.proof" params={params} label="Add proof for seller" done="Proof saved" fields={[{ name: "awb", label: "New AWB / tracking number", required: true }, { name: "courier", label: "Courier", required: true, defaultValue: c.approvedCourier }, { name: "trackingUrl", label: "Tracking link", placeholder: "https://" }, { name: "cost", label: "Amount on the receipt (Rs)", type: "number", required: true }, { name: "receiptUrl", label: "Receipt", type: "file", required: true }]} />);
  if (c.status === "shipped" && canEdit) {
    steps.push(<Step key="ok" action="selfShip.verify" params={params} fixed={{ ok: true }} variant="primary" label="Tracking is correct" title="Confirm the new tracking" done="Tracking verified, order marked as shipped" description="Open the courier's site and check the new AWB first. The order then shows as shipped with it." fields={[{ name: "trackingUrl", label: "Tracking link", defaultValue: c.trackingUrl, placeholder: "https://" }]} />);
    steps.push(<Step key="back" action="selfShip.verify" params={params} fixed={{ ok: false }} variant="danger-outline" label="Send back" title="Send the proof back" done="Sent back to the seller" fields={[{ ...note, label: "What is wrong?", required: true }]} />);
  }
  if (c.status === "verified" && !c.customerNotifiedAt && canEdit) steps.push(<Step key="told" action="selfShip.notified" params={params} label="Customer informed" done="Saved" description="Tell the customer the new tracking number first; this only records it." fields={[{ name: "channel", label: "How", type: "select", required: true, options: [{ value: "call", label: "Phone call" }, { value: "whatsapp", label: "WhatsApp" }, { value: "sms", label: "SMS" }, { value: "email", label: "Email" }] }]} />);
  if (!steps.length && !reject) return null;
  return <div className="mt-4 flex flex-wrap gap-2">{steps}{reject}</div>;
}

function MoneyBlocks({ c, canFinance }) {
  const params = { id: c.id };
  const r = c.reimbursement;
  const refundOpen = c.refund && !["received", "denied"].includes(c.refund.status);
  const hasDebit = c.ledger.some((l) => l.type === "wallet_debit");
  const entry = [{ name: "amount", label: "Amount (Rs)", type: "number", required: true }, { name: "reference", label: "Courier transaction number", required: true }, { name: "date", label: "Date", type: "date", required: true }, note];
  return (
    <>
      <Block title="Cost of this shipment">
        <DescriptionList columns={3} items={[
          { label: "Total paid out or due", value: money(c.cost.grossExposure) }, { label: "Refund received", value: money(c.cost.refunded) }, { label: c.cost.final ? "Final cost" : "Cost if no refund comes", value: <strong>{money(c.cost.netCost)}</strong> },
          c.cost.expectedRecovery > 0 && { label: "Refund still expected", value: money(c.cost.expectedRecovery) },
        ]} />
      </Block>
      <Block title="Courier refund" actions={canFinance ? (
        <>
          <Step action="recon.sync" params={params} size="xs" label="Check wallet" done="Courier wallet checked" description="Looks for the charge and the refund of the original AWB in the courier wallet." />
          {!hasDebit ? <Step action="recon.ledger" params={params} fixed={{ type: "wallet_debit" }} size="xs" label="Add charge" title="Original courier charge" done="Charge recorded" fields={entry} /> : null}
          {hasDebit && c.refund?.status !== "received" ? <Step action="recon.ledger" params={params} fixed={{ type: "wallet_refund" }} size="xs" label="Add refund" title="Courier refund received" done="Refund recorded" fields={entry} /> : null}
          {refundOpen ? <Step action="recon.refund" params={params} size="xs" label="Set status" title="Courier refund status" done="Status saved" fields={[{ name: "status", label: "Status", type: "select", required: true, options: [{ value: "requested", label: "Requested" }, { value: "pending", label: "Pending with courier" }, { value: "denied", label: "Denied by courier" }] }, note]} /> : null}
        </>
      ) : null}>
        <DescriptionList items={[{ label: "Status", value: <Status value={c.refund?.status} /> }, { label: "Expected / received", value: `${money(c.refund?.expected)} / ${money(c.refund?.received)}` }, { label: "Requested", value: when(c.refund?.requestedAt) }, { label: "Note", value: c.refund?.note || "—" }]} />
      </Block>
      <Block title="Payment to the seller" actions={canFinance && r ? (
        <>
          {r.status === "submitted" ? <Step action="recon.reimbursement" params={params} fixed={{ action: "verify" }} size="xs" label="Verify" title="Verify the receipt" done="Reimbursement verified" description={`Receipt ${money(r.claimed)}, approved limit ${money(c.approvedCap)}.`} fields={[{ name: "amount", label: "Amount to pay (Rs)", type: "number", required: true, defaultValue: String(r.payable) }, note]} /> : null}
          {r.status === "verified" ? <Step action="recon.reimbursement" params={params} fixed={{ action: "approve" }} size="xs" label="Approve payment" done="Payment approved" description={`Approve ${money(r.payable)} for the seller. The courier refund does not need to arrive first.`} /> : null}
          {r.status === "approved" ? <Step action="recon.reimbursement" params={params} fixed={{ action: "pay" }} variant="primary" size="xs" label="Record payment" title={`Record payment of ${money(r.payable)}`} done="Payment recorded" description="This records a payment you have already made. It does not send money." fields={[{ name: "settlementId", label: "Settlement / UTR number", required: true }, { name: "settlementDate", label: "Payment date", type: "date", required: true }, note]} /> : null}
          {["submitted", "verified", "approved"].includes(r.status) ? <Step action="recon.reimbursement" params={params} fixed={{ action: "reject" }} variant="danger-outline" size="xs" label="Reject" title="Reject the reimbursement" done="Reimbursement rejected" fields={[{ ...note, label: "Why is it rejected?", required: true }]} /> : null}
        </>
      ) : null}>
        {r ? (
          <DescriptionList items={[
            { label: "Status", value: <Status value={r.status} /> }, { label: "Receipt / to pay", value: `${money(r.claimed)} / ${money(r.payable)}` },
            { label: "Receipt", value: <FileLink href={r.receiptUrl} /> }, { label: "Settlement", value: r.settlementId ? `${r.settlementId} · ${r.settlementDate}` : "—" },
            { label: "Verified / approved by", value: [r.verifiedBy, r.approvedBy].filter(Boolean).join(" / ") || "—" }, { label: "Note", value: r.note || "—" },
          ]} />
        ) : <p className="text-sm text-ink-muted">The seller has not sent a receipt yet.</p>}
      </Block>
      <Block title="Money entries" actions={canFinance && c.status === "verified" ? <Step action="recon.close" params={params} size="xs" variant="primary" label="Close case" done="Case closed" description="Possible once the courier refund is received or denied and the seller payment is paid or rejected." /> : null}>
        <MiniTable empty="No entries yet." columns={[{ key: "type", label: "Entry", render: (l) => ENTRY[l.type] ?? l.type }, { key: "amount", label: "Amount", align: "right", render: (l) => money(l.amount) }, { key: "reference", label: "Reference" }, { key: "awb", label: "AWB" }, { key: "date", label: "Date" }, { key: "by", label: "By" }]} rows={c.ledger} />
      </Block>
    </>
  );
}

export function CaseDetail({ c, canEdit = false, canApprove = false, canFinance = false }) {
  return (
    <>
      <Block title="Shipment">
        <DescriptionList items={[
          { label: "Order", value: <OrderLink id={c.orderId} /> }, { label: "Status", value: <Status value={c.status} /> },
          { label: "Original AWB", value: `${c.originalAwb} · ${c.originalCourier || "—"}` }, { label: "New AWB", value: c.newAwb ? <>{c.newAwb} · {c.newCourier} {c.trackingUrl ? <FileLink href={c.trackingUrl}>Track</FileLink> : null}</> : "—" },
          { label: "Why", value: c.reason }, { label: "Evidence", value: <FileLink href={c.failureEvidenceUrl} /> },
          { label: "Not handed over", value: c.notHandedOverAt ? `${c.notHandedOverBy} · ${when(c.notHandedOverAt)}` : "Not checked" }, { label: "Original AWB cancelled", value: c.cancelConfirmedAt ? when(c.cancelConfirmedAt) : "Not confirmed" },
          { label: "To collect on delivery", value: c.amountToCollect > 0 ? money(c.amountToCollect) : "Nothing" }, { label: "Collection plan", value: c.codArrangement || "—" },
          { label: "Approved", value: c.approvedAt ? `${c.approvedCourier}, up to ${money(c.approvedCap)} · ${c.approvedBy}` : "—" }, { label: "Customer informed", value: when(c.customerNotifiedAt) },
          c.cancelNote && { label: "Cancellation note", value: c.cancelNote }, c.decisionNote && { label: "Decision note", value: c.decisionNote },
        ]} />
        {c.decideBy ? <Notice tone={c.decisionState ? "warning" : "info"} className="mt-4">{c.decisionState === "passed" ? `Late: this should have been approved or rejected by ${when(c.decideBy)}.` : `Approve or reject by ${when(c.decideBy)}.`}</Notice> : null}
        {["requested", "cancel_pending"].includes(c.status) ? <Notice tone="info" className="mt-4">Approval opens after two checks: the parcel is still with the seller, and the original AWB is cancelled.</Notice> : null}
        <NextStep c={c} canEdit={canEdit} canApprove={canApprove} />
      </Block>
      <MoneyBlocks c={c} canFinance={canFinance} />
      <Block title="All AWBs of this parcel">
        <MiniTable columns={[{ key: "no", label: "No." }, { key: "kind", label: "Type" }, { key: "awb", label: "AWB" }, { key: "courier", label: "Courier" }, { key: "by", label: "By" }, { key: "at", label: "When", render: (a) => when(a.at) }]} rows={c.attempts.map((a) => ({ ...a, id: a.no }))} />
      </Block>
      <Block title="History"><History rows={c.history} /></Block>
    </>
  );
}
