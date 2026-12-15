import "server-only";
import { api, ApiError } from "@/lib/api";

/**
 * Books (own double-entry ledger, task #140) on the admin API /admin/finance/ledger:
 *   GET  /settings · PUT /settings/lock-date { lockDate, reason }
 *   GET  /accounts?asOf · POST /accounts · PATCH /accounts/:id
 *   GET  /journals?status&source&from&to&accountId&q&page&limit · GET /journals/:id
 *   POST /journals/:id/reverse { date?, reason }
 *   GET  /reports/trial-balance?asOf · GET /reports/general-ledger?accountId&from&to
 *   GET  /audit?entity&entityId&page&limit
 *   GET  /rules · GET /rules/exceptions · POST /rules/order-delivery/run · PUT /settings/auto-post-orders { on, reason }
 * Entries are created only by system rules (no manual journal). Changes are Super Admin only (the API checks too).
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
    page: intParam(searchParams.page),
    limit: 50,
  }, "the journal entries");
}

export const getJournal = (id, user) => read(`journals/${Number.parseInt(id, 10) || 0}`, user, undefined, "the entry");

export const getTrialBalance = (searchParams, user) =>
  read("reports/trial-balance", user, { asOf: dateParam(searchParams.asOf) }, "the trial balance");

export function getGeneralLedger(searchParams, user) {
  const accountId = intParam(searchParams.accountId);
  if (!accountId) return Promise.resolve({ ok: true, data: null });
  return read("reports/general-ledger", user, { accountId, from: dateParam(searchParams.from), to: dateParam(searchParams.to) }, "the general ledger");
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

export const ITEM_FILTERS = ["active", "inactive", "sales", "purchases", "all"];

export function getItems(searchParams, user) {
  const filter = String(one(searchParams?.filter) ?? "active");
  return read("items", user, {
    filter: ITEM_FILTERS.includes(filter) ? filter : "active",
    q: String(one(searchParams?.q) ?? "").trim().slice(0, 100) || undefined,
  }, "the items");
}

export const getItem = (id, user) => read(`items/${Number.parseInt(id, 10) || 0}`, user, undefined, "the item");

/** Items are added / edited with the page's add / edit permission (the API checks it), not Super Admin only. */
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

/** values: the item form; id empty = new item. */
export function saveItem(id, values, user) {
  const text = (v) => (v == null ? null : String(v).trim() || null);
  const amount = (v) => (v === "" || v == null ? null : Number(v));
  const body = {
    name: String(values.name ?? "").trim(),
    type: values.type === "goods" ? "goods" : "service",
    unit: text(values.unit),
    hsnSac: text(values.hsnSac),
    taxPreference: text(values.taxPreference) ?? "taxable",
    gstRate: Number(values.gstRate ?? 18),
    sellable: Boolean(values.sellable),
    sellingPrice: values.sellable ? amount(values.sellingPrice) : null,
    salesAccountCode: values.sellable ? text(values.salesAccountCode) : null,
    salesDescription: values.sellable ? text(values.salesDescription) : null,
    purchasable: Boolean(values.purchasable),
    costPrice: values.purchasable ? amount(values.costPrice) : null,
    purchaseAccountCode: values.purchasable ? text(values.purchaseAccountCode) : null,
    purchaseDescription: values.purchasable ? text(values.purchaseDescription) : null,
  };
  if (id) {
    if (typeof values.isActive === "boolean") body.isActive = values.isActive;
    return writeItem(`items/${Number.parseInt(id, 10) || 0}`, user, "PATCH", body, "Could not save the item.");
  }
  return writeItem("items", user, "POST", body, "Could not create the item.");
}

export const setItemActive = (id, isActive, user) =>
  writeItem(`items/${Number.parseInt(id, 10) || 0}`, user, "PATCH", { isActive: Boolean(isActive) }, "Could not change the item.");
