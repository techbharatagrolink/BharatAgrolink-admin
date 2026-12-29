import { getCurrentAdmin } from "@/lib/auth/session";
import { apiBase } from "@/lib/api";

/*
 * Opens an invoice behind a ledger entry (Accounts, task #140):
 *   /admin/accounts/invoice?journal=<id>        the entry's first invoice (lists)
 *   /admin/accounts/invoice?key=order:..|sales:..|voucher:..|journal:..  one document (entry page, Sales, Vouchers)
 *   /admin/accounts/invoice?key=report:<journal id>  the entry's transaction report (ledger rows' document icon)
 * &download=1 opens the print dialog, titled with the invoice number, to save it as a PDF.
 * The API checks the Accounts permission.
 */
const text = (message, status) => new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(request) {
  const sp = new URL(request.url).searchParams;
  const journal = sp.get("journal") ?? "";
  const key = sp.get("key") ?? "";
  const print = sp.get("download") === "1" ? "1" : "0";
  let path;
  if (/^\d+$/.test(journal)) path = `/admin/finance/ledger/journals/${journal}/documents/first/html?print=${print}`;
  else if (/^(order:[A-Za-z0-9_-]{1,60}:[A-Za-z0-9_-]{0,60}|sales:\d{1,10}|receipt:\d{1,10}|vpay:\d{1,10}|cstmt:\d{1,10}|vstmt:\d{1,10}|voucher:\d{1,10}|journal:\d{1,10}|report:\d{1,10}|bunch:\d{1,10}|file:\d{1,10}|rsetl:setl_[A-Za-z0-9]{4,40})$/.test(key)) path = `/admin/finance/ledger/documents/html?key=${encodeURIComponent(key)}&print=${print}`;
  else return text("Unknown invoice.", 404);

  const user = await getCurrentAdmin();
  if (!user) return text("Sign in to open this invoice.", 401);
  const response = await fetch(`${apiBase()}${path}`, {
    headers: { Authorization: `Bearer ${user.token}`, Accept: "text/html" },
    cache: "no-store",
  });
  if (!response.ok) {
    const message = (await response.json().catch(() => null))?.message || "This invoice could not be opened.";
    return text(message, response.status);
  }
  return new Response(await response.text(), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } });
}
