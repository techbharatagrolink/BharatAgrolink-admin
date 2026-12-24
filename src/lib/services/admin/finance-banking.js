import "server-only";
import { api, apiForm, ApiError } from "@/lib/api";

/**
 * Accounts > Banking (task #140) on /admin/finance/ledger/banking: bank & cash accounts, statement lines (matched to
 * books entries / categorised by rule / in Bank Suspense, all automatic), statement upload, rules.
 */

const PATH = "admin/finance/ledger/banking";
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const one = (v) => (Array.isArray(v) ? v[0] : v);
const date = (v) => (DATE.test(String(one(v) ?? "")) ? String(one(v)) : undefined);
const str = (v) => String(one(v) ?? "").trim() || undefined;
const int = (v) => { const n = Number.parseInt(one(v), 10); return n > 0 ? n : undefined; };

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
    return { ok: false, message: error instanceof ApiError ? error.message : fallback };
  }
}

export const BANK_STATUSES = ["all", "matched", "categorized", "suspense", "excluded"];

export const getBankAccounts = (user) => read("accounts", user, {}, "the bank accounts");
export const getBankLines = (code, sp, user) => {
  const status = str(sp.status);
  return read("lines", user, {
    accountCode: code, status: BANK_STATUSES.includes(status) ? status : "all", from: date(sp.from), to: date(sp.to), q: str(sp.q), page: int(sp.page) ?? 1, limit: [25, 50, 100, 200].includes(int(sp.limit)) ? int(sp.limit) : 200,
  }, "the statement");
};
export const getBankImports = (code, user) => read("imports", user, { accountCode: code }, "the imports");
export const getBankRules = (user) => read("rules", user, {}, "the bank rules");

export async function uploadStatement(formData, user) {
  try {
    const { data } = await apiForm(`${PATH}/import`, { token: user.token, formData });
    return { ok: true, data };
  } catch (error) {
    return { ok: false, message: error instanceof ApiError ? error.message : "The statement could not be imported." };
  }
}

export const runBanking = (user) => write("run", user, "POST", {}, "Could not run the bank matching.");
export const saveBankRule = (id, body, user) => (id
  ? write(`rules/${id}`, user, "PATCH", body, "Could not save the rule.")
  : write("rules", user, "POST", body, "Could not save the rule."));

/* Unmatch · Reconcile · Transfer (Zoho Banking) */
export const unmatchBankLine = (id, user) => write(`lines/${id}/unmatch`, user, "POST", {}, "Could not unmatch the line.");
export const getReconcile = (code, to, user) => read("reconcile", user, { accountCode: code, to: date(to) }, "the reconciliation");
export const createReconcile = (body, user) => write("reconcile", user, "POST", body, "Could not save the reconciliation.");
export const undoReconcile = (id, user) => write(`reconcile/${id}/undo`, user, "POST", {}, "Could not undo the reconciliation.");
export const getTransferAccounts = (user) => read("transfer-accounts", user, {}, "the accounts");
export const createTransfer = (body, user) => write("transfers", user, "POST", body, "Could not save the transfer.");

/* Match Transactions · Categorize Manually (Zoho statement line panel) */
export const getManualMeta = (user) => read("manual-meta", user, {}, "the categories");
export const getLineCandidates = (id, q, user) => read(`lines/${id}/candidates`, user, { q: str(q) }, "the matching entries");
export const matchBankLine = (id, journalId, user) => write(`lines/${id}/match`, user, "POST", { journalId }, "Could not match the line.");
export const categorizeBankLine = (id, body, user) => write(`lines/${id}/categorize`, user, "POST", body, "Could not categorize the line.");
export const uncategorizeBankLine = (id, user) => write(`lines/${id}/uncategorize`, user, "POST", {}, "Could not uncategorize the line.");

/* Attach Receipt: up to 5 files of 10 MB on an expense or a bank line */
export const getAttachments = (entity, id, user) => read(`attachments/${entity}/${id}`, user, {}, "the attached files");
export async function uploadAttachments(entity, id, formData, user) {
  try {
    const { data } = await apiForm(`${PATH}/attachments/${entity}/${id}`, { token: user.token, formData });
    return { ok: true, data };
  } catch (error) {
    return { ok: false, message: error instanceof ApiError ? error.message : "The files could not be attached." };
  }
}
export const removeAttachment = (id, user) => write(`attachments/${id}/remove`, user, "POST", {}, "Could not remove the file.");
