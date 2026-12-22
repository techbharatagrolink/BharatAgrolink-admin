import "server-only";
import { adminKey, swr } from "@/lib/server-cache";
import { api, apiForm, ApiError } from "@/lib/api";
import { getResource } from "@/lib/content/admin/resources";
import { can, canExport, EXPORT_DENIED } from "@/lib/auth/permissions";
import { EXPORT_MAX_ROWS } from "@/lib/csv";
import { formFieldsFor, optionValues, validateForm, validateReason } from "@/lib/validation/admin/forms";

/** Whether a MIME type matches an `accept` list such as "image/*,.pdf". */
function accepts(accept, type) {
  return String(accept)
    .split(",")
    .map((a) => a.trim())
    .some((a) => !a || a.startsWith(".") || (a.endsWith("/*") ? String(type).startsWith(a.slice(0, -1)) : a === type));
}
import { parseListParams } from "./_query";
import { LIVE_RESOURCES } from "./live-catalog";
import { resources as cmsLive } from "./live-fragments/cms-settings";

/**
 * Generic resource service. Lists, exports, row actions and forms call the
 * admin API resource engine. Screens without an endpoint return a clear gap
 * instead of the in-memory demo store.
 */

const MAX_BULK = 200;

function liveSpec(key) {
  return cmsLive[key] ?? LIVE_RESOURCES[key] ?? null;
}

function pageCount(total, pageSize) {
  return Math.max(1, Math.ceil(total / pageSize));
}

/** pages_custom.php is already served by /admin/custom-pages. Shape it like a resource list. */
async function listCustomPages(searchParams, user) {
  const params = parseListParams(searchParams);
  const { data, meta } = await api("admin/custom-pages", {
    token: user.token,
    query: { page: params.page, limit: params.pageSize, q: params.q || undefined },
  });
  const items = Array.isArray(data) ? data : [];
  const detailed = await Promise.all(
    items.map(async (item) => {
      try {
        const { data: full } = await api(`admin/custom-pages/${item.id}`, { token: user.token });
        return full || item;
      } catch {
        return item;
      }
    }),
  );
  const total = meta?.total ?? detailed.length;
  return {
    rows: detailed.map((row) => ({
      id: row.id,
      title: row.title ?? "",
      slug: row.slug ?? "",
      body: row.content ?? "",
      updatedBy: "",
      updatedAt: row.updatedAt ?? row.createdAt ?? null,
      status: "Published",
    })),
    total,
    page: meta?.page ?? params.page,
    pageSize: params.pageSize,
    pageCount: pageCount(total, params.pageSize),
    tabCounts: null,
  };
}

async function saveCustomPage(id, values, user) {
  const { data: current } = await api(`admin/custom-pages/${encodeURIComponent(id)}`, { token: user.token });
  const { data } = await api(`admin/custom-pages/${encodeURIComponent(id)}`, {
    method: "PUT",
    token: user.token,
    body: {
      title: values.title,
      slug: current.slug,
      content: values.body ?? current.content ?? "",
      metaTitle: current.metaTitle ?? "",
      metaDescription: current.metaDescription ?? "",
      metaKeywords: current.metaKeywords ?? "",
    },
  });
  return data;
}

function listQuery(searchParams) {
  const params = parseListParams(searchParams);
  return {
    page: params.page,
    pageSize: params.pageSize,
    q: params.q || undefined,
    sort: params.sort || undefined,
    from: params.from || undefined,
    to: params.to || undefined,
    ...params.filters,
  };
}

function emptyList(message) {
  return { rows: [], total: 0, page: 1, pageSize: 25, pageCount: 1, tabCounts: null, unavailable: message };
}

function fail(error) {
  // A 403 without the API's own JSON error is Cloudflare's firewall (in front of the API) refusing the request,
  // usually an uploaded photo whose bytes look like an attack by chance; the form retries it re-encoded.
  if (error instanceof ApiError && error.status === 403 && !error.code) {
    return { ok: false, blocked: true, message: "The website's firewall (Cloudflare) refused this upload. Nothing was saved. Try saving the image in another format (e.g. JPG ↔ PNG) and upload it again." };
  }
  const field = error instanceof ApiError ? error.details?.field : undefined;
  const message = error instanceof ApiError ? error.message : "The admin API could not complete that request.";
  return { ok: false, message, fieldErrors: field ? { [field]: message } : undefined };
}

const NOT_CONNECTED = "This screen is not connected to the admin API yet.";

export async function resolveFormOptions(resource, user) {
  // all option lists at once (they were loaded one after another)
  const entries = await Promise.all(
    (resource.form?.fields ?? []).map(async (field) => {
      if (typeof field.optionsFrom === "string" && field.optionsFrom.startsWith("lookup:") && user?.token) {
        return [field.name, [...(field.options ?? []), ...(await lookupOptions(field.optionsFrom, user))]];
      }
      if (field.optionsFrom === "roles" && user?.token) {
        try {
          const data = await swr(`roles:${adminKey(user)}`, { ttlMs: 5 * 60_000, maxStaleMs: 60 * 60_000 }, async () => (await api("admin/auth/roles", { token: user.token })).data);
          return [field.name, (data || []).map((role) => ({ value: String(role.id), label: role.name }))];
        } catch {
          return [field.name, []];
        }
      }
      return null;
    }),
  );
  return Object.fromEntries(entries.filter(Boolean));
}

/**
 * Options from the API lookups (GET /admin/port/lookups/<name>), for specs like
 * "lookup:categories" or "lookup:categories?all=1". Returns [{ value, label }].
 */
export async function lookupOptions(spec, user) {
  const [name, qs = ""] = String(spec).replace(/^lookup:/, "").split("?");
  if (!/^[a-z-]+$/.test(name)) return [];
  try {
    // dropdown options (agents, categories, reasons…) change rarely: cached 5 minutes per admin, served at once while reloading
    return await swr(`lookup:${adminKey(user)}:${name}?${qs}`, { ttlMs: 5 * 60_000, maxStaleMs: 60 * 60_000 }, async () => {
      const { data } = await api(`admin/port/lookups/${name}`, { token: user.token, query: Object.fromEntries(new URLSearchParams(qs)) });
      return (data || []).map((o) => ({ value: String(o.value), label: o.label }));
    });
  } catch {
    return [];
  }
}

/** Resolves `optionsFrom` on filter definitions so dropdowns have their options at render time. */
export async function resolveFilterOptions(resource, user) {
  if (!user?.token) return resource.filters ?? [];
  return Promise.all(
    (resource.filters ?? []).map(async (f) => {
      if (!f.optionsFrom) return f;
      const opts = await lookupOptions(f.optionsFrom, user);
      return { ...f, options: [...(f.options ?? []), ...opts] };
    }),
  );
}

/** Predefined reject reasons (seller_flag_reason) of a type, for actions with `confirm.reasonType`. */
export const rejectReasonOptions = (type, user) => lookupOptions(`lookup:reject-reasons?type=${encodeURIComponent(String(type ?? ""))}`, user);

/** Fills `confirm.reasonOptions` (reject reasons) and `assign.options` (assign.optionsFrom) on actions. */
export async function withReasonOptions(actions = [], user) {
  return Promise.all(
    actions.map(async (a) => {
      let next = a;
      if (a.confirm?.reasonType != null) next = { ...next, confirm: { ...next.confirm, reasonOptions: await rejectReasonOptions(a.confirm.reasonType, user) } };
      if (a.assign?.optionsFrom) next = { ...next, assign: { ...next.assign, options: await lookupOptions(a.assign.optionsFrom, user) } };
      return next;
    }),
  );
}

export async function listResource(key, searchParams, user) {
  const resource = getResource(key);
  if (!resource) throw new Error(`Unknown resource ${key}`);
  const spec = liveSpec(key);
  if (!spec) return emptyList(NOT_CONNECTED);
  if (!user?.token) return emptyList("Your session has expired. Please log in again.");
  if (key === "cms.pages") {
    try {
      return await listCustomPages(searchParams, user);
    } catch (error) {
      return emptyList(error instanceof ApiError ? error.message : "Could not load custom pages.");
    }
  }
  try {
    const { data } = await api(`admin${spec.path}`, { token: user.token, query: listQuery(searchParams) });
    return data;
  } catch (error) {
    return emptyList(error instanceof ApiError ? error.message : "Could not load this list from the admin API.");
  }
}

/**
 * One record of a resource, as the API's resource engine returns it (GET <path>/:id), for the detail modal.
 * Checks the role's "view" permission here too (the API checks it again).
 */
export async function getResourceRecord(key, id, user) {
  const resource = getResource(key);
  if (!resource) return { ok: false, message: "Unknown list." };
  if (!can(user, resource.permission, "view")) return { ok: false, message: "You do not have permission to view this record." };
  const spec = liveSpec(key);
  if (!spec || key === "cms.pages") return { ok: false, message: "Full details are not available for this list." };
  if (!user?.token) return { ok: false, message: "Your session has expired. Please log in again." };
  try {
    const { data } = await api(`admin${spec.path}/${encodeURIComponent(String(id))}`, { token: user.token });
    return { ok: true, record: data ?? null };
  } catch (error) {
    return { ok: false, message: error instanceof ApiError ? error.message : "Could not load this record." };
  }
}

/**
 * Every row matching the list's filters (the API's resource engine returns up to EXPORT_MAX_ROWS and
 * writes an "Exported" audit entry). Super admins only.
 */
export async function exportResource(key, searchParams, user) {
  const resource = getResource(key);
  if (!resource?.exportable) return { ok: false, message: "Export is not available for this list." };
  if (!canExport(user)) return { ok: false, message: EXPORT_DENIED };
  if (!can(user, resource.permission, "view")) return { ok: false, message: "You do not have permission to export this list." };
  const spec = liveSpec(key);
  if (!spec) return { ok: false, message: NOT_CONNECTED };

  // For /admin/vendors, upstream defines GET /admin/vendors/:id before /admin/vendors/export,
  // which captures :id="export" and throws "Invalid input: expected number, received NaN".
  // Bypass the broken /export route for vendors and fetch directly from the primary list endpoint.
  const bypassExportEndpoint = spec.path === "/vendors";

  if (!bypassExportEndpoint) {
    try {
      // `exportPath`: the list is read from another endpoint than the resource engine's (cms.pages).
      const { data } = await api(`admin${spec.exportPath ?? spec.path}/export`, { token: user.token, query: listQuery(searchParams) });
      let rows = data?.rows || (Array.isArray(data) ? data : []);
      if (resource.decorate) rows = rows.map(resource.decorate);
      console.info(`[Audit] User ${user?.email || user?.id} exported resource "${key}" (${rows.length} rows)`);
      return { ok: true, rows, truncated: rows.length >= EXPORT_MAX_ROWS };
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        return fail(error);
      }
      // If the dedicated /export endpoint fails, fall through to query the list endpoint directly
    }
  }

  try {
    const baseQuery = listQuery(searchParams);
    const pageSize = Math.min(EXPORT_MAX_ROWS, 500);
    const first = await api(`admin${spec.path}`, {
      token: user.token,
      query: { ...baseQuery, page: 1, pageSize },
    });

    let rawRows = Array.isArray(first.data?.rows) ? [...first.data.rows] : Array.isArray(first.data) ? [...first.data] : [];
    const total = Number(first.data?.total ?? rawRows.length);
    const actualPageSize = Number(first.data?.pageSize ?? pageSize) || pageSize;
    const maxPages = Math.min(Math.ceil(total / actualPageSize), Math.ceil(EXPORT_MAX_ROWS / actualPageSize));

    for (let p = 2; p <= maxPages && rawRows.length < total && rawRows.length < EXPORT_MAX_ROWS; p++) {
      const next = await api(`admin${spec.path}`, {
        token: user.token,
        query: { ...baseQuery, page: p, pageSize: actualPageSize },
      });
      const nextRows = Array.isArray(next.data?.rows) ? next.data.rows : Array.isArray(next.data) ? next.data : [];
      if (!nextRows.length) break;
      rawRows.push(...nextRows);
    }

    if (resource.decorate) rawRows = rawRows.map(resource.decorate);
    console.info(`[Audit] User ${user?.email || user?.id} exported resource "${key}" (${rawRows.length} rows)`);
    return { ok: true, rows: rawRows, truncated: total > EXPORT_MAX_ROWS };
  } catch (error) {
    return fail(error);
  }
}

export async function runResourceAction(key, actionId, ids, user, rawReason, rawValue) {
  const resource = getResource(key);
  if (!resource) return { ok: false, message: "Unknown list." };
  const found = [...(resource.rowActions ?? []), ...(resource.bulkActions ?? [])].find((a) => a.id === actionId && (a.effect || a.assign));
  if (!found) return { ok: false, message: "This action is not available." };
  let action = found;
  if (found.assign?.type === "datetime") {
    // A date + time picked in the dialog: the API action checks it (e.g. a publish time must be in the future).
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(rawValue ?? ""))) return { ok: false, message: `Choose a date and time for “${found.assign.label}”.` };
  } else if (found.assign) {
    const options = found.assign.optionsFrom ? await lookupOptions(found.assign.optionsFrom, user) : found.assign.options;
    const raw = String(rawValue ?? "");
    const sep = raw.indexOf("\u001e");
    const token = sep === -1 ? raw : raw.slice(0, sep).trim();
    const invoice = sep === -1 ? "" : raw.slice(sep + 1).trim();
    if (!optionValues(options).includes(token) || (sep !== -1 && actionId !== "status")) {
      return { ok: false, message: `Choose a valid option for “${found.assign.label}”.` };
    }
    if (sep !== -1 && !invoice) return { ok: false, message: "This line has no seller invoice, so its status cannot be set." };
    // assign.run: the API action takes the picked value; otherwise the value is written to assign.field.
    action = found.assign.run ? found : { ...found, label: `${found.assign.label}: ${rawValue}`, effect: { set: { [found.assign.field]: rawValue } } };
  }
  if (!can(user, resource.permission, action.permission ?? "edit")) return { ok: false, message: "You do not have permission to perform this action." };
  if (found.adminOnly && !user.role?.superAdmin) return { ok: false, message: "Only a super admin can do this." };

  const idList = Array.isArray(ids) ? ids.slice(0, MAX_BULK) : [];
  if (!idList.length) return { ok: false, message: "Select at least one row." };

  const needsReason = Boolean(action.confirm?.requireReason);
  const reasonCheck = validateReason(rawReason, needsReason, action.confirm?.reasonType != null ? 1 : 5);
  if (!reasonCheck.ok) return { ok: false, message: reasonCheck.error };

  const spec = liveSpec(key);
  if (!spec) return { ok: false, message: NOT_CONNECTED };
  try {
    const { data } = await api(`admin${spec.path}/actions/${encodeURIComponent(actionId)}`, {
      method: "POST",
      token: user.token,
      body: { ids: idList, reason: reasonCheck.reason || undefined, value: rawValue || undefined },
    });
    return { ok: true, message: data?.message || `${action.label} completed.` };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Create (id = null) or update a record through the resource form.
 * The API validates the values again and writes the audit log.
 */
export async function saveResourceRecord(key, id, input, user, rawReason) {
  const resource = getResource(key);
  if (!resource?.form) return { ok: false, message: "This list cannot be edited." };
  const isNew = id == null || id === "";
  const permissionAction = isNew ? "add" : "edit";
  if (!can(user, resource.permission, permissionAction)) return { ok: false, message: "You do not have permission to perform this action." };

  const reasonCheck = validateReason(rawReason, Boolean(resource.form.requireReason));
  if (!reasonCheck.ok) return { ok: false, message: reasonCheck.error, fieldErrors: { __reason: reasonCheck.error } };

  const spec = liveSpec(key);
  if (!spec) return { ok: false, message: NOT_CONNECTED };

  const optionSets = await resolveFormOptions(resource, user);
  const fields = formFieldsFor(resource.form.fields, isNew);
  // Forms with file fields arrive as FormData: values as JSON in __values, files by field name.
  const files = [];
  let raw = input;
  if (typeof FormData !== "undefined" && input instanceof FormData) {
    try {
      raw = JSON.parse(String(input.get("__values") || "{}"));
    } catch {
      return { ok: false, message: "The form could not be read." };
    }
    for (const field of fields.filter((f) => f.type === "file")) {
      const file = input.get(field.name);
      if (!file || typeof file !== "object" || !file.size) continue;
      if (field.maxBytes && file.size > field.maxBytes) return { ok: false, message: `${field.label} is too large.`, fieldErrors: { [field.name]: `${field.label} is too large.` } };
      if (field.accept && !accepts(field.accept, file.type)) return { ok: false, message: `${field.label}: this file type is not allowed.`, fieldErrors: { [field.name]: "This file type is not allowed." } };
      files.push([field.name, file]);
    }
  }
  const version = !isNew && typeof raw?.__version === "string" ? raw.__version : undefined;
  const { ok, values, errors } = validateForm(fields, raw, optionSets);
  if (!ok) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: errors };

  const payload = { ...values };
  for (const field of fields) if (field.type === "file") delete payload[field.name];
  if (isNew && payload.password === "") delete payload.password;

  if (key === "cms.pages") {
    if (isNew) return { ok: false, message: "New custom pages are added from the existing custom-pages API. This screen edits pages that already exist." };
    try {
      const data = await saveCustomPage(id, payload, user);
      return { ok: true, message: `${resource.title}: changes saved.`, id: data?.id ?? id };
    } catch (error) {
      return fail(error);
    }
  }

  try {
    const path = isNew ? `admin${spec.path}` : `admin${spec.path}/${encodeURIComponent(id)}`;
    let data;
    if (files.length) {
      const form = new FormData();
      form.set("values", JSON.stringify(payload));
      if (reasonCheck.reason) form.set("reason", reasonCheck.reason);
      if (version) form.set("version", version);
      for (const [name, file] of files) form.set(name, file, file.name || name);
      ({ data } = await apiForm(path, { token: user.token, method: isNew ? "POST" : "PUT", formData: form }));
    } else {
      ({ data } = await api(path, {
        method: isNew ? "POST" : "PUT",
        token: user.token,
        body: { values: payload, reason: reasonCheck.reason || undefined, version },
      }));
    }
    return { ok: true, message: isNew ? `${resource.title}: record created.` : `${resource.title}: changes saved.`, id: data?.id ?? id };
  } catch (error) {
    return fail(error);
  }
}
