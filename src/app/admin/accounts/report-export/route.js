import { getCurrentAdmin } from "@/lib/auth/session";
import { apiBase } from "@/lib/api";

/*
 * CSV download of an Activity report (Accounts, task #140):
 *   /admin/accounts/report-export?report=audit-trail|transaction-proof&<the report's filters>
 * The API builds the CSV and checks the Accounts permission.
 */
const REPORTS = { "audit-trail": "reports/audit-trail", "transaction-proof": "reports/transaction-proof" };
const KEEP = ["from", "to", "entity", "action", "user", "q", "source", "level"];
const text = (message, status) => new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(request) {
  const sp = new URL(request.url).searchParams;
  const path = REPORTS[sp.get("report") ?? ""];
  if (!path) return text("Unknown report.", 404);
  const user = await getCurrentAdmin();
  if (!user) return text("Sign in to download this report.", 401);
  const q = new URLSearchParams({ format: "csv" });
  for (const k of KEEP) { const v = sp.get(k); if (v) q.set(k, v.slice(0, 120)); }
  const response = await fetch(`${apiBase()}/admin/finance/ledger/${path}?${q}`, { headers: { Authorization: `Bearer ${user.token}` }, cache: "no-store" });
  if (!response.ok) {
    const message = (await response.json().catch(() => null))?.message || "The report could not be downloaded.";
    return text(message, response.status);
  }
  return new Response(await response.text(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": response.headers.get("content-disposition") ?? `attachment; filename="${sp.get("report")}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
