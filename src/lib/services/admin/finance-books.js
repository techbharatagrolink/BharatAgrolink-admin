import "server-only";
import { api, apiForm, ApiError } from "@/lib/api";

/**
 * Books (own double-entry ledger, task #140) on the admin API /admin/finance/ledger:
 *   GET  /settings · PUT /settings/lock-date { lockDate, reason }
 *   GET  /accounts?asOf · POST /accounts · PATCH /accounts/:id
 *   GET  /journals?status&source&from&to&accountId&q&page&limit · GET /journals/:id
 *   POST /journals/:id/reverse { date?, reason }
 *   POST /journals/:id/edit { entryDate?, reference, narration, reason, lines }
 *   GET  /journals/:id/documents · /journals/:id/documents/first/html?print · /documents/html?key&print (invoices, opened by
 *        src/app/admin/accounts/invoice/route.js)
 *   GET  /reports/trial-balance?asOf · GET /reports/general-ledger?accountId&from&to
 *   GET  /reports/{profit-and-loss,cash-flow,gst-summary,day-book,account-transactions}?from&to · /reports/balance-sheet?asOf
 *   GET  /audit?entity&entityId&page&limit
 *   GET  /rules · GET /rules/exceptions · POST /rules/order-delivery/run · PUT /settings/auto-post-orders { on, reason }
 *   POST /journals { entryDate, reference, narration, lines } (manual journal)
 *   GET  /reports/gstr-1?month · /reports/gstr-3b?month · POST /reports/gstr-2b (file + month)
 * Entries come from system rules, plus manual journals. Changes are Super Admin only (the API checks too).
 */

const PATH = "admin/finance/ledger";
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const one = (v) => (Array.isArray(v) ? v[0] : v);
export const dateParam = (v) => {
  const s = String(one(v) ?? "");
  return DATE.test(s) ? s : undefined;
};
const intParam = (v) => {
  const n = Number.parseInt(one(v), 10);
  return n > 0 ? n : undefined;
};

async function read(path, user, query, what) {
  try {
    const { data } = await api(`${PATH}/${path}`, { token: user.token, query });
    return { ok: true, data };
  } catch (error) {
    return { ok: false, message: error instanceof ApiError ? error.message : `Could not load ${what} from the admin API.` };
  }
}

async function write(path, user, method, body, fallback) {
  if (!user?.role?.superAdmin) return { ok: false, message: "Only the Super Admin can do this." };
  try {
    const { data } = await api(`${PATH}/${path}`, { token: user.token, method, body });
    return { ok: true, data };
  } catch (error) {
    if (!(error instanceof ApiError)) return { ok: false, message: fallback };
    const fieldErrors = {};
    for (const issue of Array.isArray(error.details) ? error.details : []) {
      if (issue?.path) fieldErrors[String(issue.path)] ??= issue.message;
    }
    return { ok: false, message: error.message, ...(Object.keys(fieldErrors).length ? { fieldErrors } : {}) };
  }
}

export const getBooksSettings = (user) => read("settings", user, undefined, "the books settings");

export const getAccounts = (searchParams, user) =>
  read("accounts", user, { asOf: dateParam(searchParams?.asOf) }, "the chart of accounts");

export function getJournals(searchParams, user) {
  const status = String(one(searchParams.status) ?? "");
  return read("journals", user, {
    status: ["draft", "posted", "void"].includes(status) ? status : undefined,
    source: String(one(searchParams.source) ?? "").trim().slice(0, 30) || undefined,
    from: dateParam(searchParams.from),
    to: dateParam(searchParams.to),
    accountId: intParam(searchParams.accountId),
    q: String(one(searchParams.q) ?? "").trim().slice(0, 100) || undefined,
    showReversed: one(searchParams.showReversed) === "1" ? "1" : undefined,
    page: intParam(searchParams.page),
    limit: 50,
  }, "the journal entries");
}

/** Accounts > Vouchers: receipt (RCV), refund (RFV) and payment (PV) vouchers. */
export function getVouchers(searchParams, user) {
  const type = String(one(searchParams.type) ?? "");
  const status = String(one(searchParams.status) ?? "");
  return read("vouchers", user, {
    type: ["RCV", "RFV", "PV"].includes(type) ? type : undefined,
    status: ["active", "cancelled"].includes(status) ? status : undefined,
    from: dateParam(searchParams.from),
    to: dateParam(searchParams.to),
    q: String(one(searchParams.q) ?? "").trim().slice(0, 100) || undefined,
    page: intParam(searchParams.page),
    limit: 50,
  }, "the vouchers");
}

export const getJournal = (id, user) => read(`journals/${Number.parseInt(id, 10) || 0}`, user, undefined, "the entry");
/** [{ key, no, label }]: the invoices an entry was posted from (View / Download invoice). */
export const getJournalContacts = (user) => read("contacts", user, undefined, "the contacts");
export const getJournalActivity = (id, user) => read(`journals/${Number.parseInt(id, 10) || 0}/activity`, user, undefined, "the activity log");
/** The entry's transaction details: lines, taxes, order, related entries, original files (Transaction Details page + Excel). */
export const getJournalTransaction = (id, user) => read(`journals/${Number.parseInt(id, 10) || 0}/transaction`, user, undefined, "the transaction details");
export const getJournalOrderTrail = (id, user) => read(`journals/${Number.parseInt(id, 10) || 0}/order-trail`, user, undefined, "where the order money went");
export const getJournalDocuments = (id, user) => read(`journals/${Number.parseInt(id, 10) || 0}/documents`, user, undefined, "the invoices of the entry");

export const getTrialBalance = (searchParams, user) =>
  read("reports/trial-balance", user, { asOf: dateParam(searchParams.asOf) }, "the trial balance");

export function getGeneralLedger(searchParams, user) {
  const accountId = intParam(searchParams.accountId);
  if (!accountId) return Promise.resolve({ ok: true, data: null });
  return read("reports/general-ledger", user, { accountId, from: dateParam(searchParams.from), to: dateParam(searchParams.to), showReversed: searchParams.showReversed === "1" ? "1" : undefined, q: String(one(searchParams.q) ?? "").trim().slice(0, 100) || undefined }, "the general ledger");
}

const periodQuery = (sp) => ({ from: dateParam(sp.from), to: dateParam(sp.to) });
const pageParam = (v) => intParam(v) ?? 1;
const ACCOUNT_CLASSES = ["asset", "liability", "equity", "income", "expense"];

export const getProfitAndLoss = (sp, user) => read("reports/profit-and-loss", user, periodQuery(sp), "the profit and loss");
export const getBalanceSheet = (sp, user) => read("reports/balance-sheet", user, { asOf: dateParam(sp.asOf) }, "the balance sheet");
export const getCashFlow = (sp, user) => read("reports/cash-flow", user, periodQuery(sp), "the cash flow statement");
export const getGstSummary = (sp, user) => read("reports/gst-summary", user, periodQuery(sp), "the GST summary");
export const getDayBook = (sp, user) => read("reports/day-book", user, {
  ...periodQuery(sp), source: String(one(sp.source) ?? "") || undefined, page: pageParam(sp.page),
}, "the day book");
export function getAccountTransactions(sp, user) {
  const cls = String(one(sp.accountClass) ?? "");
  return read("reports/account-transactions", user, {
    ...periodQuery(sp), accountClass: ACCOUNT_CLASSES.includes(cls) ? cls : undefined,
    accountId: intParam(sp.accountId), page: pageParam(sp.page), q: String(one(sp.q) ?? "").trim().slice(0, 100) || undefined,
  }, "the account transactions");
}

export function getAudit(searchParams, user) {
  const entity = String(one(searchParams.entity) ?? "");
  return read("audit", user, {
    entity: ["journal", "account", "setting", "item"].includes(entity) ? entity : undefined,
    page: intParam(searchParams.page),
    limit: 50,
  }, "the audit log");
}

export const getRules = (user) => read("rules", user, undefined, "the automatic entry rules");
export const getRuleExceptions = (user) => read("rules/exceptions", user, { limit: 200 }, "the rule exceptions");

export const runOrderRule = (user) => write("rules/order-delivery/run", user, "POST", {}, "Could not run the order rule.");

export function setAutoPostOrders(on, reason, user) {
  return write("settings/auto-post-orders", user, "PUT", { on: Boolean(on), reason: String(reason ?? "").trim() }, "Could not change automatic posting.");
}

export function reverseJournal(id, { date, reason }, user) {
  const body = { reason: String(reason ?? "").trim() };
  if (DATE.test(String(date ?? ""))) body.date = date;
  return write(`journals/${Number.parseInt(id, 10) || 0}/reverse`, user, "POST", body, "Could not reverse the entry.");
}

const PARTY_TYPES = ["seller", "vendor", "customer"];
/** Journal lines for the API; the Contact (party) and order / document tag ride along so statements keep the line. */
function linesBody(lines) {
  return (Array.isArray(lines) ? lines : []).map((l) => ({
    accountId: Number(l.accountId) || 0,
    debit: Number(l.debit) || 0,
    credit: Number(l.credit) || 0,
    description: String(l.description ?? "").trim(),
    partyType: PARTY_TYPES.includes(l.partyType) && l.partyId ? l.partyType : null,
    partyId: PARTY_TYPES.includes(l.partyType) && l.partyId ? String(l.partyId).slice(0, 50) : null,
    refType: l.refType ? String(l.refType).slice(0, 20) : null,
    refId: l.refId ? String(l.refId).slice(0, 120) : null,
  }));
}

/** Edits a posted entry by hand: the API reverses it and posts the corrected entry. Super Admin only. */
export function editJournal(id, { entryDate, reference, narration, reason, lines }, user) {
  const body = {
    reason: String(reason ?? "").trim(),
    narration: String(narration ?? "").trim(),
    reference: String(reference ?? "").trim(),
    lines: linesBody(lines),
  };
  if (DATE.test(String(entryDate ?? ""))) body.entryDate = entryDate;
  return write(`journals/${Number.parseInt(id, 10) || 0}/edit`, user, "POST", body, "Could not save the entry.");
}


/** A manual journal (Accountant > Manual Journals), posted at once. Super Admin only. */
export function createManualJournal({ entryDate, reference, narration, lines }, user) {
  return write("journals", user, "POST", {
    entryDate: String(entryDate ?? ""), reference: String(reference ?? "").trim(), narration: String(narration ?? "").trim(), lines: linesBody(lines),
  }, "Could not post the journal.");
}

/* ---------- GST returns ---------- */
const MONTH = /^20\d{2}-(0[1-9]|1[0-2])$/;
/** Last month (IST) as YYYY-MM: the default return period. */
export const lastMonthIst = () => { const d = new Date(Date.now() + 330 * 60000); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); };
export const monthParam = (v) => (MONTH.test(String(one(v) ?? "")) ? String(one(v)) : undefined);
export const getGstr1 = (sp, user) => read("reports/gstr-1", user, { month: monthParam(sp.month), span: ["quarter", "year"].includes(sp.span) ? sp.span : undefined }, "GSTR-1");
export const getGstr3b = (sp, user) => read("reports/gstr-3b", user, { month: monthParam(sp.month) }, "GSTR-3B");
export async function reconcileGstr2b(formData, user) {
  try {
    const { data } = await apiForm(`${PATH}/reports/gstr-2b`, { token: user.token, formData });
    return { ok: true, data };
  } catch (error) {
    return { ok: false, message: error instanceof ApiError ? error.message : "Could not read the GSTR-2B file." };
  }
}

/** Settlement mode (escrow addendum): { mode: 'direct' | 'escrow', escrowFrom, refundCreditsMin }. Super Admin only. */
export function setSettlementMode(values, user, reason) {
  return write("settings/settlement-mode", user, "PUT", {
    mode: values?.mode === "escrow" ? "escrow" : "direct", escrowFrom: DATE.test(String(values?.escrowFrom ?? "")) ? values.escrowFrom : "",
    refundCreditsMin: Number(values?.refundCreditsMin) || 0, refundCreditsOpening: Math.max(0, Number(values?.refundCreditsOpening) || 0),
    reason: String(reason ?? "").trim(),
  }, "Could not change the settlement mode.");
}

export function setLockDate(lockDate, reason, user) {
  return write("settings/lock-date", user, "PUT", { lockDate: DATE.test(String(lockDate ?? "")) ? lockDate : "", reason: String(reason ?? "").trim() },
    "Could not change the lock date.");
}

/** values: { code, name, accountClass, detailType, parentCode, isActive, note, reason } */
export function saveAccount(id, values, user) {
  const clean = (v) => (v == null ? undefined : String(v).trim());
  const body = {
    code: clean(values.code),
    name: clean(values.name),
    accountClass: clean(values.accountClass),
    detailType: clean(values.detailType) || null,
    parentCode: clean(values.parentCode) || null,
    note: clean(values.note) || null,
  };
  if (id) {
    if (typeof values.isActive === "boolean") body.isActive = values.isActive;
    if (values.reason) body.reason = clean(values.reason);
    return write(`accounts/${Number.parseInt(id, 10) || 0}`, user, "PATCH", body, "Could not save the account.");
  }
  return write("accounts", user, "POST", { ...body, isGroup: Boolean(values.isGroup) }, "Could not create the account.");
}

/* ---------- Items (Accounts > Items) ---------- */

export const ITEM_FILTERS = ["active", "sales", "purchases", "goods", "services", "inactive", "all"];
export const ITEM_SORTS = ["name", "rate", "purchase_rate", "hsn", "created"];

export function getItems(searchParams, user) {
  const filter = String(one(searchParams?.filter) ?? "active");
  const sort = String(one(searchParams?.sort) ?? "name");
  return read("items", user, {
    filter: ITEM_FILTERS.includes(filter) ? filter : "active",
    sort: ITEM_SORTS.includes(sort) ? sort : "name",
    q: String(one(searchParams?.q) ?? "").trim().slice(0, 100) || undefined,
  }, "the items");
}

export const getItem = (id, user) => read(`items/${Number.parseInt(id, 10) || 0}`, user, undefined, "the item");
export const getItemHistory = (id, user) => read(`items/${Number.parseInt(id, 10) || 0}/history`, user, undefined, "the item history");
export const getItemUnits = (user) => read("items/units", user, undefined, "the units");
export const getExemptionReasons = (user) => read("items/exemption-reasons", user, undefined, "the exemption reasons");
export const getInvalidHsnSac = (user) => read("items/hsn-check", user, undefined, "the HSN / SAC check");

export function searchHsnSac(type, q, user) {
  return read("items/hsn-search", user, { type: type === "service" ? "service" : "goods", q: String(q ?? "").trim().slice(0, 100) }, "HSN / SAC codes");
}

/** Items are added / edited with the page's add / edit / delete permission (the API checks it), not Super Admin only. */
async function writeItem(path, user, method, body, fallback) {
  try {
    const { data } = await api(`${PATH}/${path}`, { token: user.token, method, body });
    return { ok: true, data };
  } catch (error) {
    if (!(error instanceof ApiError)) return { ok: false, message: fallback };
    const fieldErrors = {};
    for (const issue of Array.isArray(error.details) ? error.details : []) {
      if (issue?.path) fieldErrors[String(issue.path)] ??= issue.message;
    }
    return { ok: false, message: error.message, ...(Object.keys(fieldErrors).length ? { fieldErrors } : {}) };
  }
}

const TAX_PREFS = ["taxable", "non_taxable", "out_of_scope", "non_gst"];

/** The API body for one item from form / CSV values. */
export function itemBody(values) {
  const text = (v) => (v == null ? null : String(v).trim() || null);
  const amount = (v) => (v === "" || v == null ? null : Number(v));
  const taxPreference = TAX_PREFS.includes(values.taxPreference) ? values.taxPreference : "taxable";
  const taxable = taxPreference === "taxable";
  return {
    name: String(values.name ?? "").trim(),
    type: values.type === "goods" ? "goods" : "service",
    unit: text(values.unit),
    hsnSac: text(values.hsnSac),
    taxPreference,
    exemptionReason: taxPreference === "non_taxable" ? text(values.exemptionReason) : null,
    gstRate: taxable ? Number(values.gstRate ?? 18) : 0,
    interGstRate: taxable ? Number(values.interGstRate ?? values.gstRate ?? 18) : 0,
    sellable: Boolean(values.sellable),
    sellingPrice: values.sellable ? amount(values.sellingPrice) : null,
    salesAccountCode: values.sellable ? text(values.salesAccountCode) : null,
    salesDescription: values.sellable ? text(values.salesDescription) : null,
    purchasable: Boolean(values.purchasable),
    costPrice: values.purchasable ? amount(values.costPrice) : null,
    purchaseAccountCode: values.purchasable ? text(values.purchaseAccountCode) : null,
    purchaseDescription: values.purchasable ? text(values.purchaseDescription) : null,
    preferredVendor: values.purchasable ? text(values.preferredVendor) : null,
  };
}

/** values: the item form; id empty = new item. */
export function saveItem(id, values, user) {
  const body = itemBody(values);
  if (id) {
    if (typeof values.isActive === "boolean") body.isActive = values.isActive;
    return writeItem(`items/${Number.parseInt(id, 10) || 0}`, user, "PATCH", body, "Could not save the item.");
  }
  return writeItem("items", user, "POST", body, "Could not create the item.");
}

export const setItemActive = (id, isActive, user) =>
  writeItem(`items/${Number.parseInt(id, 10) || 0}`, user, "PATCH", { isActive: Boolean(isActive) }, "Could not change the item.");

export const deleteItem = (id, user) =>
  writeItem(`items/${Number.parseInt(id, 10) || 0}`, user, "DELETE", {}, "Could not delete the item.");

export const addItemUnit = (code, name, user) =>
  writeItem("items/units", user, "POST", { code: String(code ?? "").trim(), name: String(name ?? "").trim() }, "Could not add the unit.");

export const importItems = (rows, user) =>
  writeItem("items/import", user, "POST", { rows: rows.map(itemBody) }, "Could not import the items.");

export const updateItemHsn = (id, hsnSac, user) =>
  writeItem(`items/${Number.parseInt(id, 10) || 0}`, user, "PATCH", { hsnSac: String(hsnSac ?? "").trim() }, "Could not save the code.");

/* Activity reports (Reports Center > Activity). */
const str80 = (v) => String(one(v) ?? "").trim().slice(0, 80) || undefined;
export const getAuditTrail = (sp, user) => read("reports/audit-trail", user, {
  ...periodQuery(sp), entity: str80(sp.entity), action: str80(sp.action), user: str80(sp.user), q: str80(sp.q), page: pageParam(sp.page),
}, "the audit trail");
export const getTransactionProof = (sp, user) => read("reports/transaction-proof", user, {
  ...periodQuery(sp), source: str80(sp.source), level: ["strong", "internal", "missing"].includes(String(one(sp.level))) ? String(one(sp.level)) : undefined,
  q: str80(sp.q), page: pageParam(sp.page),
}, "the transaction proof report");

/** Zoho table reports (sales / purchases / accountant): GET /reports/table/:key?from&to&asOf. */
export const getTableReport = (key, sp, user) => read(`reports/table/${encodeURIComponent(key)}`, user, {
  from: dateParam(sp.from), to: dateParam(sp.to), asOf: dateParam(sp.asOf),
}, "the report");
