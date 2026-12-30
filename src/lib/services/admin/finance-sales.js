import "server-only";
import { api, ApiError } from "@/lib/api";

/**
 * Accounts > Sales (task #140) on the admin API /admin/finance/ledger/sales:
 *   GET  /meta (customers) · GET /customers?q
 *   GET  /docs?type=invoice|credit_note&source&status&customerId&q&from&to&page · GET /docs/:id · POST /docs · POST /docs/:id/void
 *   GET  /receipts?source&customerId&q&from&to&page · POST /receipts · POST /receipts/:id/void
 *   GET  /ar-aging?asOf · POST /run
 *   GET  /sellers (balance per seller vs payout screen) · GET /sellers/:vendorId/statement?from&to&kind&page[&format=csv]
 * Documents come from the payout lines (BAL service charge invoices) and the ads module; offline ad invoices and
 * their receipts are the only ones raised here. The API posts every entry.
 */

const PATH = "admin/finance/ledger/sales";
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const one = (v) => (Array.isArray(v) ? v[0] : v);
const date = (v) => (DATE.test(String(one(v) ?? "")) ? String(one(v)) : undefined);
const int = (v) => { const n = Number.parseInt(one(v), 10); return n > 0 ? n : undefined; };
const str = (v) => String(one(v) ?? "").trim() || undefined;
const pick = (v, list, dflt) => (list.includes(one(v)) ? one(v) : dflt);

export const SALES_SOURCES = ["all", "bal_service", "banner_ad", "offline"];
export const SALES_STATUSES = ["all", "open", "partial", "paid", "void"];
export const RECEIPT_SOURCES = ["all", "payout", "banner_ad", "offline"];

async function read(path, user, query, what) {
  try {
    const { data } = await api(`${PATH}/${path}`, { token: user.token, query });
    return { ok: true, data };
  } catch (error) {
    return { ok: false, message: error instanceof ApiError ? error.message : `Could not load ${what} from the admin API.` };
  }
}

async function write(path, user, body, fallback) {
  try {
    const { data } = await api(`${PATH}/${path}`, { token: user.token, method: "POST", body });
    return { ok: true, data };
  } catch (error) {
    if (!(error instanceof ApiError)) return { ok: false, message: fallback };
    const fieldErrors = {};
    for (const issue of Array.isArray(error.details) ? error.details : []) {
      if (issue?.path) fieldErrors[String(issue.path)] ??= issue.message;
    }
    if (error.details?.field) fieldErrors[error.details.field] ??= error.message;
    return { ok: false, message: error.message, ...(Object.keys(fieldErrors).length ? { fieldErrors } : {}) };
  }
}

export const getSalesMeta = (user) => read("meta", user, {}, "the customers");
export const getCustomers = (sp, user) => read("customers", user, { q: str(sp.q) }, "the customers");
export const getSalesDocs = (type, sp, user) => read("docs", user, {
  type, source: pick(sp.source, SALES_SOURCES, "all"), status: pick(sp.status, SALES_STATUSES, "all"), customerId: int(sp.customerId),
  q: str(sp.q), from: date(sp.from), to: date(sp.to), page: int(sp.page) ?? 1,
}, type === "credit_note" ? "the credit notes" : "the invoices");
export const getSalesDoc = (id, user) => read(`docs/${id}`, user, {}, "the invoice");
export const getReceipts = (sp, user) => read("receipts", user, {
  source: pick(sp.source, RECEIPT_SOURCES, "all"), customerId: int(sp.customerId), q: str(sp.q), from: date(sp.from), to: date(sp.to), page: int(sp.page) ?? 1,
}, "the payments received");
export const getSellerBalances = (user) => read("sellers", user, {}, "the seller balances");
export const STATEMENT_KINDS = ["all", "opening", "sale", "payout", "other"];
export const getSellerStatement = (vendorId, sp, user) => read(`sellers/${encodeURIComponent(vendorId)}/statement`, user, {
  from: date(sp.from), to: date(sp.to), kind: pick(sp.kind, STATEMENT_KINDS, "all"), view: pick(sp.view, ["lines", "payouts"], "lines"), page: int(sp.page) ?? 1,
}, "the seller statement");
export const getSellerInvoiceFiles = (vendorId, user) => read(`sellers/${encodeURIComponent(vendorId)}/invoice-files`, user, {}, "the invoices from Drive");
export const getArAging = (sp, user) => read("ar-aging", user, { asOf: date(sp.asOf) }, "the AR aging");

export const createSalesDoc = (body, user) => write("docs", user, body, "Could not save the invoice.");
export const createReceipt = (body, user) => write("receipts", user, body, "Could not save the payment.");
export const voidSales = (kind, id, user) => write(`${kind === "receipt" ? "receipts" : "docs"}/${id}/void`, user, {}, "Could not void it.");
export const runSales = (user) => write("run", user, {}, "Could not run the sales rules.");
export const getReceipt = (id, user) => read(`receipts/${id}`, user, {}, "the payment");

/* Zoho screens: customer view / edit, edit invoice + payment, refund, comments & history, send by email. */
async function send(path, user, method, body, fallback) {
  try {
    const { data } = await api(`${PATH}/${path}`, { token: user.token, method, body });
    return { ok: true, data };
  } catch (error) {
    if (!(error instanceof ApiError)) return { ok: false, message: fallback };
    const fieldErrors = {};
    for (const issue of Array.isArray(error.details) ? error.details : []) if (issue?.path) fieldErrors[String(issue.path)] ??= issue.message;
    if (error.details?.field) fieldErrors[error.details.field] ??= error.message;
    return { ok: false, message: error.message, ...(Object.keys(fieldErrors).length ? { fieldErrors } : {}) };
  }
}
export const getCustomer = (id, user) => read(`customers/${id}`, user, {}, "the customer");
export const saveCustomer = (id, body, user) => (id ? send(`customers/${id}`, user, "PATCH", body, "Could not save the customer.") : send("customers", user, "POST", body, "Could not save the customer."));
export const updateSalesDoc = (id, body, user) => send(`docs/${id}`, user, "PATCH", body, "Could not save the invoice.");
export const updateReceipt = (id, body, user) => send(`receipts/${id}`, user, "PATCH", body, "Could not save the payment.");
export const refundReceipt = (id, body, user) => send(`receipts/${id}/refund`, user, "POST", body, "Could not record the refund.");
export const getHistory = (kind, id, user) => read(`history/${kind}/${id}`, user, {}, "the history");
export const addComment = (kind, id, body, user) => send(`comments/${kind}/${id}`, user, "POST", { body }, "Could not add the comment.");
export const sendSalesDoc = (kind, id, body, user) => send(`send/${kind}/${id}`, user, "POST", body, "Could not send the email.");
