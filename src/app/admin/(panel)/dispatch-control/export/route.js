import { assertExport } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { csvText, exportFileName, formatExportDate } from "@/lib/csv";
import { loadDispatch } from "@/lib/services/admin/dispatch";

/* CSV of the dispatch control lists: ?kind=board|exceptions|reconciliation|penalties|audit plus that list's own filters. */
const d = (k) => (r) => formatExportDate(r[k]);
const KINDS = {
  board: { permission: "dispatch.control", path: "board", filters: ["tab", "q"], max: 1000, columns: [["Order", "orderId"], ["Seller ID", "sellerId"], ["Seller", "sellerName"], ["Status", "status"], ["Waiting for", "current"], ["Overdue", (r) => (r.breached ? "Yes" : "No")], ["Deadline", d("dueAt")], ["Owner", "ownerName"], ["Courier", "courier"], ["AWB", "awb"], ["Received", d("receivedAt")], ["Reviewed", d("reviewedAt")], ["Ready", d("readyAt")], ["Manifest", d("manifestedAt")], ["Pickup scheduled", d("pickupScheduledAt")], ["Pickup failed", d("pickupFailedAt")]] },
  exceptions: { permission: "dispatch.control", path: "exceptions", filters: ["status", "level", "unowned", "q"], max: 1000, columns: [["Case", "id"], ["Order", "orderId"], ["Seller", "sellerName"], ["Delay", "typeLabel"], ["Reason", "reasonLabel"], ["Confirmed", (r) => (r.reasonConfirmed ? "Yes" : "No")], ["Responsible", "responsible"], ["Owner", "ownerName"], ["Level", "levelLabel"], ["Status", "status"], ["Corrective action", "correctiveAction"], ["Found", d("detectedAt")], ["Resolved", d("resolvedAt")]] },
  reconciliation: { permission: "dispatch.recon", path: "reconciliation", filters: ["view", "q", "from", "to"], max: 5000, columns: [["Case", "id"], ["Order", "orderId"], ["Seller ID", "sellerId"], ["Seller", "sellerName"], ["Case status", "status"], ["Original AWB", "originalAwb"], ["New AWB", "newAwb"], ["Courier charge", "refundExpected"], ["Refund received", "refundReceived"], ["Refund status", "refundStatus"], ["Refund expected", "expectedRecovery"], ["Receipt amount", "claimed"], ["Approved limit", "approvedCap"], ["Seller payment", "payable"], ["Payment status", "reimbursementStatus"], ["Settlement", "settlementId"], ["Settlement date", "settlementDate"], ["Total exposure", "grossExposure"], ["Net cost", "netCost"], ["Final", (r) => (r.final ? "Yes" : "No")]] },
  penalties: { permission: "dispatch.penalties", path: "penalties", filters: ["status", "q", "from", "to"], max: 5000, columns: [["Case", "id"], ["Seller ID", "sellerId"], ["Seller", "sellerName"], ["Order", "orderId"], ["Violation", "violationLabel"], ["Breach date", "breachDate"], ["Clause", "agreementClause"], ["Agreement version", "agreementVersion"], ["Amount", "amount"], ["Actual loss included", "lossAmount"], ["Status", "status"], ["Notice", d("noticeSentAt")], ["Appealed", d("appealedAt")], ["Appeal decision", "appealDecision"], ["Approved by", "approvedBy"], ["Payout cycle", "payoutCycle"], ["Settlement", "settlementRef"]] },
  audit: { permission: "dispatch.report", path: "audit", filters: ["from", "to"], max: 5000, columns: [["No.", "id"], ["When", d("at")], ["Area", "entity"], ["Record", "entityId"], ["Action", "action"], ["By", "by"], ["By type", "byType"], ["Detail", "detail"]] },
};
const text = (message, status) => new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

export async function GET(request) {
  const gate = await assertExport();
  if (!gate.ok) return text(gate.message, gate.status);
  const sp = new URL(request.url).searchParams;
  const kind = Object.hasOwn(KINDS, sp.get("kind") ?? "") ? KINDS[sp.get("kind")] : null;
  if (!kind) return text("Unknown export.", 400);
  if (!can(gate.user, kind.permission, "view")) return text("You do not have permission to export this.", 403);
  const query = Object.fromEntries(kind.filters.map((k) => [k, sp.get(k)]).filter(([, v]) => v));
  const rows = [];
  // At most 20 full pages; the API sorts newest / most urgent first.
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await loadDispatch(gate.user, kind.path, { ...query, page, pageSize: kind.max });
    if (error) return text(error.message, error.status || 502);
    rows.push(...data.rows);
    if (rows.length >= data.total || !data.rows.length) break;
  }
  const csv = csvText(kind.columns.map(([label]) => label), rows.map((r) => kind.columns.map(([, get]) => (typeof get === "function" ? get(r) : (r[get] ?? "")))));
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${exportFileName(`dispatch-${sp.get("kind")}`)}"`, "Cache-Control": "no-store" } });
}
