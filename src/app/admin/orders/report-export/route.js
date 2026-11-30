import { proxyFileDownload } from "@/lib/admin-file-proxy";
import { canExportOrderReport } from "@/lib/auth/permissions";

/**
 * Order Report export as a file with the admin session token:
 * /admin/orders/report-export?orderId&vendorId&status&dateType&from&to&cycle&month&format=xlsx|csv&columns=...&ids=... -> /admin/orders/report/export
 * `ids`: the rows the table's header filters left, when any is on.
 */
const PARAMS = ["orderId", "vendorId", "status", "dateType", "from", "to", "cycle", "month", "format", "columns", "ids"];

export function GET(request) {
  return proxyFileDownload(request, "admin/orders/report/export", PARAMS, { allowed: canExportOrderReport });
}
