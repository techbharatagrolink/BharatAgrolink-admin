import { assertPermission } from "@/lib/auth/session";
import { apiBase } from "@/lib/api";

/* Seller statement CSV with the admin session token (same permission as the books). */
const text = (message, status) => new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request, { params }) {
  const auth = await assertPermission("finance.books", "view");
  if (!auth.ok) return text(auth.message || "Not allowed.", 403);
  const { id } = await params;
  const incoming = new URL(request.url).searchParams;
  const query = new URLSearchParams({ format: "csv" });
  for (const k of ["from", "to"]) if (DATE.test(incoming.get(k) ?? "")) query.set(k, incoming.get(k));
  const response = await fetch(`${apiBase()}/admin/finance/ledger/sales/sellers/${encodeURIComponent(decodeURIComponent(id))}/statement?${query}`, {
    headers: { Authorization: `Bearer ${auth.user.token}` }, cache: "no-store",
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    return text(payload?.message || `The file could not be created (${response.status}).`, response.status);
  }
  return new Response(await response.text(), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store",
      "Content-Disposition": response.headers.get("content-disposition") || 'attachment; filename="seller-statement.csv"',
    },
  });
}
