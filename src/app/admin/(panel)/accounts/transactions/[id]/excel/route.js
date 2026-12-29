import { getCurrentAdmin } from "@/lib/auth/session";
import { apiBase } from "@/lib/api";

/*
 * The entry's Transaction Report as Excel, laid out like the printed report (header, Type / Reference / Narration,
 * Invoices & proof, Entry, GST / TCS / TDS, related entries). The API builds the file; the invoice links in it open
 * on this admin site. The API checks the Accounts permission.
 */
const text = (message, status) => new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

function originOf(request) {
  const h = request.headers;
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = (h.get("x-forwarded-proto") || new URL(request.url).protocol.replace(":", "")).split(",")[0].trim();
  return host ? `${proto}://${host}` : new URL(request.url).origin;
}

export async function GET(request, { params }) {
  const { id } = await params;
  if (!/^\d{1,10}$/.test(String(id))) return text("Unknown entry.", 404);
  const user = await getCurrentAdmin();
  if (!user) return text("Sign in to download this file.", 401);
  const origin = encodeURIComponent(originOf(request));
  const response = await fetch(`${apiBase()}/admin/finance/ledger/journals/${id}/transaction.xlsx?origin=${origin}`, {
    headers: { Authorization: `Bearer ${user.token}` }, cache: "no-store",
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    return text(payload?.message || "The file could not be created.", response.status);
  }
  return new Response(await response.arrayBuffer(), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": response.headers.get("content-disposition") || `attachment; filename="transaction-${id}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
