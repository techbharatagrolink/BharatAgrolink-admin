import { getCurrentAdmin } from "@/lib/auth/session";
import { apiBase } from "@/lib/api";

/* Change audit as CSV (same filters as the table), for any signed-in admin; hidden changes only for super admins (API). */
const ALLOWED = ["platform", "type", "size", "status", "q", "from", "to"];
const text = (message, status) => new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

export async function GET(request) {
  const user = await getCurrentAdmin();
  if (!user) return text("Sign in to download this file.", 401);
  const incoming = new URL(request.url).searchParams;
  const query = new URLSearchParams(ALLOWED.filter((k) => incoming.get(k)).map((k) => [k, incoming.get(k)]));
  const response = await fetch(`${apiBase()}/admin/release-notes/export.csv?${query}`, { headers: { Authorization: `Bearer ${user.token}` }, cache: "no-store" });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    return text(payload?.message || `The file could not be created (${response.status}).`, response.status);
  }
  return new Response(await response.text(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="change-audit-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
