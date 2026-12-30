import "server-only";
import { api, ApiError } from "@/lib/api";

/**
 * Accounts > Purchases (task #140) on the admin API /admin/finance/ledger/purchases:
 *   GET  /meta (accounts for the forms, states, GST treatments)
 *   GET|POST /vendors · GET|PATCH /vendors/:id
 *   GET|POST /expenses?from&to&q&vendorId&accountCode&status&page · GET|PATCH /expenses/:id · POST /expenses/:id/void
 *   GET  /expenses/by-category?from&to
 *   GET|POST /bills?status&vendorId&q&page · GET|PATCH /bills/:id · POST /bills/:id/void
 *   GET|POST /payments?vendorId&q&page · GET /payments/:id · POST /payments/:id/void
 *   GET|POST /vendor-credits · GET|PATCH /vendor-credits/:id · POST /vendor-credits/:id/void|apply · DELETE .../applications/:aid
 *   GET|POST /recurring · PATCH /recurring/:id · POST /recurring/:id/create
 *   GET  /reports/ap-aging?asOf · GET /history/:entity/:id
 * Saving posts the ledger entry at once; voiding reverses it (the API does the accounting).
 */

const PATH = "admin/finance/ledger/purchases";
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const one = (v) => (Array.isArray(v) ? v[0] : v);
const date = (v) => (DATE.test(String(one(v) ?? "")) ? String(one(v)) : undefined);
const int = (v) => { const n = Number.parseInt(one(v), 10); return n > 0 ? n : undefined; };
const str = (v) => String(one(v) ?? "").trim() || undefined;

async function read(path, user, query, what) {
  try {
    const { data } = await api(`${PATH}/${path}`, { token: user.token, query });
    return { ok: true, data };
  } catch (error) {
    return { ok: false, message: error instanceof ApiError ? error.message : `Could not load ${what} from the admin API.` };
  }
}

async function write(path, user, method, body, fallback) {
  try {
    const { data } = await api(`${PATH}/${path}`, { token: user.token, method, body });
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

export const getPurchaseMeta = (user) => read("meta", user, {}, "the purchase settings");

export const VENDOR_STATUSES = ["active", "inactive", "all"];
export const getVendors = (sp, user) => {
  const status = str(sp.status);
  return read("vendors", user, { q: str(sp.q), status: VENDOR_STATUSES.includes(status) ? status : "active" }, "vendors");
};
export const getVendor = (id, user) => read(`vendors/${id}`, user, {}, "the vendor");
/** Invoice PDFs from Google Drive that belong to the provider, each with its entry. */
export const getVendorInvoiceFiles = (id, user) => read(`vendors/${id}/invoice-files`, user, {}, "the invoices from Drive");
export const postForeignInvoice = (id, amount, user) => write(`invoice-files/${Number.parseInt(id, 10) || 0}/rupees`, user, "POST", { amount }, "Could not add this invoice.");

export const getExpenses = (sp, user) => read("expenses", user, {
  from: date(sp.from), to: date(sp.to), q: str(sp.q), vendorId: int(sp.vendorId), accountCode: str(sp.accountCode), page: int(sp.page) ?? 1,
}, "expenses");
export const getExpense = (id, user) => read(`expenses/${id}`, user, {}, "the expense");
export const getExpensesByCategory = (sp, user) => read("expenses/by-category", user, { from: date(sp.from), to: date(sp.to) }, "expenses by category");

export const BILL_FILTERS = ["all", "unpaid", "overdue", "open", "partially_paid", "paid", "void"];
export const getBills = (sp, user) => {
  const status = str(sp.status);
  return read("bills", user, { status: BILL_FILTERS.includes(status) ? status : "all", vendorId: int(sp.vendorId), q: str(sp.q), page: int(sp.page) ?? 1 }, "bills");
};
export const getBill = (id, user) => read(`bills/${id}`, user, {}, "the bill");

export const getVendorPayments = (sp, user) => read("payments", user, { vendorId: int(sp.vendorId), q: str(sp.q), page: int(sp.page) ?? 1 }, "payments made");
export const getVendorPayment = (id, user) => read(`payments/${id}`, user, {}, "the payment");

export const CREDIT_FILTERS = ["all", "open", "closed", "void"];
export const getVendorCredits = (sp, user) => read("vendor-credits", user, {
  status: CREDIT_FILTERS.includes(one(sp.status)) ? one(sp.status) : "all", vendorId: int(sp.vendorId), q: str(sp.q), page: int(sp.page) ?? 1,
}, "vendor credits");
export const getVendorCredit = (id, user) => read(`vendor-credits/${id}`, user, {}, "the vendor credit");
export const getRecurringProfiles = (user) => read("recurring", user, {}, "recurring bills and expenses");

export const getApAging = (sp, user) => read("reports/ap-aging", user, { asOf: date(sp.asOf) }, "the AP aging");
export const getPurchaseHistory = (entity, id, user) => read(`history/${entity}/${id}`, user, {}, "the history");

/* ---------- writes ---------- */

const KINDS = { vendor: "vendors", expense: "expenses", bill: "bills", payment: "payments", credit: "vendor-credits" };

export function savePurchase(kind, id, body, user) {
  const base = KINDS[kind];
  if (!base) return Promise.resolve({ ok: false, message: "Unknown document." });
  return id ? write(`${base}/${id}`, user, "PATCH", body, `Could not save the ${kind}.`) : write(base, user, "POST", body, `Could not save the ${kind}.`);
}

export function voidPurchase(kind, id, reason, user) {
  const base = KINDS[kind];
  if (!base || kind === "vendor") return Promise.resolve({ ok: false, message: "This cannot be voided." });
  return write(`${base}/${id}/void`, user, "POST", { reason }, `Could not void the ${kind}.`);
}

export const applyVendorCredit = (id, body, user) => write(`vendor-credits/${Number.parseInt(id, 10) || 0}/apply`, user, "POST", body, "Could not apply the credit.");
export const removeCreditApplication = (id, applicationId, user) =>
  write(`vendor-credits/${Number.parseInt(id, 10) || 0}/applications/${Number.parseInt(applicationId, 10) || 0}`, user, "DELETE", undefined, "Could not remove the credit from the bill.");
export const createRecurringProfile = (body, user) => write("recurring", user, "POST", body, "Could not save the recurring profile.");
export const updateRecurringProfile = (id, body, user) => write(`recurring/${Number.parseInt(id, 10) || 0}`, user, "PATCH", body, "Could not change the recurring profile.");
export const createRecurringNow = (id, body, user) => write(`recurring/${Number.parseInt(id, 10) || 0}/create`, user, "POST", body, "Could not create it.");
