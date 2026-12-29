import { getCurrentAdmin } from "@/lib/auth/session";
import { apiBase } from "@/lib/api";

/*
 * Excel of one entry's transaction report (what the ledger's document icon used to open): the entry and its lines,
 * GST / TCS / TDS, where the money came from, every related entry of the same order / bank line, and links to the
 * ORIGINAL invoice files we received (vendor / Meta / bank PDFs), never the invoices we generate.
 * The API checks the Accounts permission.
 */
const text = (message, status) => new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
const n = (v) => (Number(v) ? Math.round(Number(v) * 100) / 100 : "");
const dmy = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? "")); return m ? `${m[3]}-${m[2]}-${m[1]}` : String(d ?? ""); };

function originOf(request) {
  const h = request.headers;
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || new URL(request.url).protocol.replace(":", "");
  return host ? `${proto}://${host}` : new URL(request.url).origin;
}

export async function GET(request, { params }) {
  const { id } = await params;
  if (!/^\d{1,10}$/.test(String(id))) return text("Unknown entry.", 404);
  const user = await getCurrentAdmin();
  if (!user) return text("Sign in to download this file.", 401);
  const response = await fetch(`${apiBase()}/admin/finance/ledger/journals/${id}/transaction`, { headers: { Authorization: `Bearer ${user.token}` }, cache: "no-store" });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.data) return text(payload?.message || "The file could not be created.", response.status || 500);
  const d = payload.data;
  const j = d.journal;
  const o = d.order;
  const origin = originOf(request);
  const XLSX = await import("xlsx");

  const rows = [];
  const links = []; // [rowIndex, colIndex, url]
  const push = (...r) => rows.push(r);
  push("Transaction Report", j.journalNo);
  push("Company", d.company?.legalName ?? "", "GSTIN", d.company?.gstin ?? "");
  push();
  push("Date", dmy(j.date));
  push("Type", j.type);
  push("Reference", j.reference ?? "");
  push("Narration", j.narration ?? "");
  push("Entry amount", n(j.total));
  if (j.cancelled) push("Status", "Reversed / void");
  if (o) {
    push();
    push("Order", o.orderId);
    push("Customer", o.customer ?? "");
    push("Delivery address", o.address ?? "");
    push("Phone", o.phone ?? "");
    push("Payment mode", o.paymentMode ?? "");
    push("Courier", o.courier ?? "");
    push("AWB", o.awb ?? "");
    push("Seller(s)", (o.sellers ?? []).join(", "));
  }
  push();
  push("ENTRY");
  push("Account code", "Account", "Party", "Order / Ref", "Details", "Debit", "Credit");
  for (const l of d.lines) push(l.code, l.name, l.party ?? "", l.refId ?? "", l.description ?? "", n(l.debit), n(l.credit));
  push("", "", "", "", "Total", n(d.lines.reduce((s, l) => s + l.debit, 0)), n(d.lines.reduce((s, l) => s + l.credit, 0)));
  if (d.taxes.length) {
    push();
    push("GST / TCS / TDS");
    push("Account code", "Account", "Party", "", "", "Debit", "Credit");
    for (const t of d.taxes) push(t.code, t.name, t.party ?? "", "", "", n(t.debit), n(t.credit));
  }
  const t = d.trail ?? {};
  if (t.kind === "settlement" && t.items?.length) {
    push();
    push(`PAYMENTS IN THIS RAZORPAY SETTLEMENT${t.utr ? ` (UTR ${t.utr})` : ""}`);
    push("Date", "Type", "Payment / Refund ID", "Order", "Amount", "Fee", "GST", "Net");
    for (const i of t.items) push(dmy(i.date), i.type, i.id, i.orderId ?? "No order linked", n(i.amount), n(i.fee), n(i.gst), n(i.net));
  }
  if (t.kind === "payout" && t.items?.length) {
    push();
    push(`ORDER LINES PAID IN THIS PAYOUT (UTR ${t.utr ?? ""})`);
    push("Order", "Product", "Qty", "Delivered", "Gross", "Paid to seller");
    for (const i of t.items) push(i.orderId, i.product ?? "", i.qty, dmy(i.delivered), n(i.gross), n(i.paid));
  }
  push();
  push("ORIGINAL INVOICES (files received)");
  if (!d.originals.length) push("No original invoice file is linked to this entry.");
  for (const f of d.originals) {
    const url = `${origin}/admin/accounts/invoice?key=${encodeURIComponent(f.key)}`;
    links.push([rows.length, 1, url]);
    push(f.no ?? "Original invoice", "Open original invoice");
  }

  const main = XLSX.utils.aoa_to_sheet(rows);
  for (const [r, c, url] of links) {
    const ref = XLSX.utils.encode_cell({ r, c });
    if (main[ref]) main[ref].l = { Target: url, Tooltip: url };
  }
  main["!cols"] = [{ wch: 18 }, { wch: 36 }, { wch: 30 }, { wch: 24 }, { wch: 60 }, { wch: 12 }, { wch: 12 }, { wch: 12 }];

  const rel = [["Entry", "Date", "Type", "Narration", "Account code", "Account", "Party", "Order / Ref", "Debit", "Credit"]];
  for (const r of d.related) for (const l of r.lines) rel.push([r.journalNo, dmy(r.date), r.type, r.narration ?? "", l.code, l.name, l.party ?? "", l.refId ?? "", n(l.debit), n(l.credit)]);
  if (rel.length === 1) rel.push(["No related entries."]);
  const relSheet = XLSX.utils.aoa_to_sheet(rel);
  relSheet["!cols"] = [{ wch: 12 }, { wch: 12 }, { wch: 18 }, { wch: 50 }, { wch: 12 }, { wch: 34 }, { wch: 28 }, { wch: 24 }, { wch: 12 }, { wch: 12 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, main, "Transaction");
  XLSX.utils.book_append_sheet(wb, relSheet, "Related entries");
  const buffer = XLSX.write(wb, { bookType: "xlsx", type: "buffer" });
  return new Response(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${j.journalNo}-transaction.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
