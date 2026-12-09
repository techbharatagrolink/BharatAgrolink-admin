import { assertExport } from "@/lib/auth/session";
import { apiBase } from "@/lib/api";

const KEYS = new Set(["all", "search", "organic", "health", "products", "ai", "tasks"]);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const text = (message, status) => new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

/** SEO Reports download (Excel or CSV) for the chosen date range; super admins only. The API builds the file and logs the export. */
export async function GET(request) {
  const auth = await assertExport();
  if (!auth.ok) return text(auth.status === 401 ? "Sign in to download this report." : auth.message, auth.status);

  const incoming = new URL(request.url).searchParams;
  const key = incoming.get("report") || "all";
  if (!KEYS.has(key)) return text("Unknown report.", 400);
  const params = new URLSearchParams({ format: incoming.get("format") === "csv" ? "csv" : "xlsx" });
  for (const name of ["from", "to"]) {
    const value = incoming.get(name);
    if (value && DAY.test(value)) params.set(name, value);
  }

  const response = await fetch(`${apiBase()}/admin/seo/reports/${key}/export?${params}`, {
    headers: { Authorization: `Bearer ${auth.user.token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    const message = (await response.json().catch(() => null))?.message || "The report could not be created.";
    return text(message, response.status);
  }
  return new Response(response.body, {
    headers: {
      "Content-Type": response.headers.get("content-type") ?? "application/octet-stream",
      "Content-Disposition": response.headers.get("content-disposition") ?? `attachment; filename="seo-report-${key}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
