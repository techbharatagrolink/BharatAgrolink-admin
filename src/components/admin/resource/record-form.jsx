"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { unstable_isUnrecognizedActionError, usePathname, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { FileInput } from "@/components/ui/file-input";
import { Notice } from "@/components/ui/page";
import { ProductHtmlEditor } from "@/components/admin/products/product-html-editor";
import { formFieldsFor, validateForm } from "@/lib/validation/admin/forms";
import { leadLookupAction } from "@/lib/actions/admin/crm-sheet";
import { slugify, smartSlugify } from "@/lib/utils";

export const SOURCE_LABEL = { account: "website / app account", order: "last order" };

/**
 * `lookup: "crmLead"` on the mobile field of "Add lead": once 10 digits are typed, fill the empty fields from what is
 * already known (website account, last order) and say if this number already has a lead (one lead per mobile).
 * Fields the user already typed are never overwritten.
 */
export function useCrmLeadLookup(enabled, setValues, fields = []) {
  const [state, setState] = useState(null);
  const asked = useRef("");
  /** Called with every new value of the mobile field. */
  const check = (mobile) => {
    const digits = String(mobile ?? "").replace(/\D/g, "").slice(-10);
    if (!enabled) return;
    if (!/^[6-9]\d{9}$/.test(digits)) {
      asked.current = "";
      setState(null);
      return;
    }
    if (asked.current === digits) return;
    asked.current = digits;
    setState({ loading: true });
    leadLookupAction(digits).then((res) => {
      if (asked.current !== digits) return; // the number changed meanwhile
      if (!res?.ok) return setState({ error: res?.message || "Could not look the number up." });
      const { existingLead, fill = {}, from = {} } = res.data ?? {};
      setValues((v) => {
        const next = { ...v };
        const filled = [];
        for (const [field, value] of Object.entries(fill)) {
          // empty, or still the field's default (e.g. Land unit "Acre"): the known value may replace it
          const def = fields.find((f) => f.name === field)?.default;
          const untouched = !String(next[field] ?? "").trim() || (def != null && String(next[field]) === String(def));
          if (field in next && untouched && value != null && value !== "") {
            next[field] = String(value);
            filled.push(field);
          }
        }
        setState({ existingLead, filled, from });
        return next;
      });
    });
  };
  return { state, check };
}

function LookupNotice({ state, fields }) {
  if (!state) return null;
  if (state.loading) return <p className="text-small text-ink-muted">Checking this number…</p>;
  if (state.error) return <p className="text-small text-ink-muted">{state.error}</p>;
  const lead = state.existingLead;
  const label = (name) => fields.find((f) => f.name === name)?.label ?? name;
  const sources = [...new Set((state.filled ?? []).map((f) => SOURCE_LABEL[state.from?.[f]] ?? state.from?.[f]).filter(Boolean))];
  return (
    <div className="space-y-2">
      {lead ? (
        <Notice tone="warning">
          This number already has lead <b>{lead.code || `#${lead.id}`}</b>
          {lead.name ? ` (${lead.name})` : ""}
          {lead.agent ? `, agent ${lead.agent}` : ""}. One lead per number:{" "}
          <Link href={`/admin/crm/leads/${lead.id}`} className="font-medium text-brand-700 underline">
            open that lead
          </Link>{" "}
          instead of adding it again.
        </Notice>
      ) : null}
      {state.filled?.length ? (
        <p className="text-small text-success-ink">
          Filled {state.filled.map(label).join(", ")} from the customer&apos;s {sources.join(" and ")}. Check and change if needed.
        </p>
      ) : !lead ? (
        <p className="text-small text-ink-muted">New number: nothing saved about this customer yet.</p>
      ) : null}
    </div>
  );
}

/** `hidden` fields with `fromQuery` take their value from the page URL (e.g. ?attributeId=12) when the record has none. */
function initialValues(fields, record, query) {
  const values = {};
  for (const field of fields) {
    const raw = record?.[field.name] ?? (field.fromQuery ? query?.get(field.fromQuery) : null);
    if (field.type === "checkbox") values[field.name] = raw === true || raw === 1 || raw === "1" ? "1" : record ? "" : field.default ? "1" : "";
    else if (field.type === "multiselect") values[field.name] = Array.isArray(raw) ? raw.map(String) : typeof raw === "string" && raw ? raw.split(",").map((s) => s.trim()) : [];
    else if (field.type === "file") values[field.name] = null;
    else if (raw == null) values[field.name] = field.default != null && !record ? String(field.default) : "";
    else if (field.type === "date") values[field.name] = String(raw).slice(0, 10);
    else if (field.type === "datetime") values[field.name] = String(raw).replace(" ", "T").slice(0, 16);
    else values[field.name] = String(raw);
  }
  return values;
}

/*
 * Unsaved form kept across a reload. A save fails without reaching the server when the admin was deployed again
 * while the form was open (the page's save action no longer exists): the typed values are kept in this tab, the
 * page reloads onto the new version, and opening the same record's form fills them back in. Kept 2 hours.
 */
const DRAFT_PREFIX = "ba_form_draft:";
const DRAFT_TTL_MS = 2 * 3600e3;
const draftKey = (pathname, record) => `${DRAFT_PREFIX}${pathname}:${record?.id ?? "new"}`;

function takeDraft(key) {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    window.sessionStorage.removeItem(key);
    const draft = JSON.parse(raw);
    return draft && Date.now() - Number(draft.at) < DRAFT_TTL_MS && draft.values && typeof draft.values === "object" ? draft.values : null;
  } catch {
    return null;
  }
}

function keepDraft(key, values) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), values }));
    return true;
  } catch {
    return false;
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/*
 * Cloudflare's firewall (in front of the admin) scans uploaded files, and the raw bytes of an ordinary photo can
 * match an attack pattern by chance: that photo is then refused every time and the save fails as "could not reach
 * the server". The same picture saved again as WebP has different bytes, so a failed save with a photo is retried
 * with it re-encoded (same size, high quality; WebP keeps PNG transparency). GIF / SVG are left as they are.
 */
const REENCODABLE = /^image\/(jpeg|png|webp)$/i;
const MAX_SIDE = 4096;

async function reencodeImage(file, quality) {
  if (!file || !REENCODABLE.test(file.type) || typeof createImageBitmap !== "function") return null;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", quality));
    if (!blob || blob.type !== "image/webp") return null;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "") || "image"}.webp`, { type: "image/webp" });
  } catch {
    return null;
  }
}

/** The picked files with their photos re-encoded (null when none of them can be). */
async function reencodedFiles(files, quality) {
  let changed = false;
  const out = {};
  for (const [name, file] of Object.entries(files)) {
    const again = file ? await reencodeImage(file, quality) : null;
    if (again) changed = true;
    out[name] = again ?? file;
  }
  return changed ? out : null;
}

/**
 * Drawer form driven by a resource `form` config. Validates in the browser for
 * quick feedback; the server action validates again and is authoritative.
 */
export function RecordFormDrawer({ open, onClose, title, description, fields: allFields, record, optionSets = {}, requireReason, onSubmit }) {
  const baseFields = formFieldsFor(allFields, !record);
  const query = useSearchParams();
  const pathname = usePathname();
  const storeKey = draftKey(pathname, record);
  // values typed before the page had to reload (see takeDraft), else the record's own
  const [restored] = useState(() => takeDraft(storeKey));
  const [values, setValues] = useState(() => (restored ? { ...initialValues(baseFields, record, query), ...restored } : initialValues(baseFields, record, query)));
  // `labelBy: { field, labels }`: a label that follows another field's value (Add lead: "Farmer name" /
  // "Retailer name" / "Distributor name" from Farmer / Dealer), in the form and in its error messages
  const fields = baseFields.map((f) => {
    const label = f.labelBy?.labels?.[values[f.labelBy.field]];
    return label ? { ...f, label } : f;
  });
  const [files, setFiles] = useState({});
  const [errors, setErrors] = useState({});
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState(null);
  const [saving, startSaving] = useTransition();
  const [manualSlugs, setManualSlugs] = useState(() => {
    const out = {};
    for (const f of baseFields) {
      if (f.slugFrom && (record?.[f.name] || restored?.[f.name])) out[f.name] = true;
    }
    return out;
  });
  const lookupField = !record ? fields.find((f) => f.lookup === "crmLead") : null;
  const lookup = useCrmLeadLookup(Boolean(lookupField), setValues, fields);

  const set = (name, value) => {
    const fieldDef = fields.find((f) => f.name === name);
    if (fieldDef?.slugFrom) {
      setManualSlugs((m) => ({ ...m, [name]: String(value ?? "").trim() !== "" }));
    }
    setValues((v) => {
      const next = { ...v, [name]: value };
      for (const f of fields) {
        if (f.slugFrom === name && !manualSlugs[f.name]) {
          next[f.name] = smartSlugify(value, f.maxLength ?? 75);
        }
      }
      return next;
    });
    if (lookupField && name === lookupField.name) lookup.check(value);
    if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }));
  };

  const pickFile = (field, file) => {
    if (file && field.maxBytes && file.size > field.maxBytes) {
      setErrors((e) => ({ ...e, [field.name]: `File must be ${Math.round(field.maxBytes / 1024 / 1024)} MB or smaller.` }));
      return;
    }
    setFiles((f) => ({ ...f, [field.name]: file || undefined }));
    if (errors[field.name]) setErrors((e) => ({ ...e, [field.name]: undefined }));
  };

  /** With file fields the values travel as JSON in a FormData next to the files. */
  // __version: the record version this form was opened with, so the API refuses the save if someone
  // else changed the record in the meantime (edit-conflict check).
  const payload = (sentFiles = files) => {
    const sent = record?._version ? { ...values, __version: record._version } : values;
    if (!fields.some((f) => f.type === "file")) return sent;
    const body = new FormData();
    body.set("__values", JSON.stringify(sent));
    for (const [name, file] of Object.entries(sentFiles)) if (file) body.set(name, file, file.name);
    return body;
  };

  const submit = (event) => {
    event.preventDefault();
    const check = validateForm(fields, values, optionSets);
    const nextErrors = { ...check.errors };
    for (const f of fields) if (f.type === "file" && f.required && !files[f.name] && !record?.[f.name]) nextErrors[f.name] = `${f.label} is required.`;
    if (requireReason && reason.trim().length < 5) nextErrors.__reason = "Please give a reason (at least 5 characters).";
    setErrors(nextErrors);
    const hiddenError = fields.find((f) => f.type === "hidden" && nextErrors[f.name]);
    if (hiddenError) setFormError(`${hiddenError.label} is missing. Open this list from its parent page.`);
    if (Object.keys(nextErrors).length) {
      // The error may sit above or below the visible part of a long form: name the fields next to Save
      // and bring the first one into view.
      const bad = fields.filter((f) => nextErrors[f.name]);
      if (!hiddenError) setFormError(`Please fix: ${bad.map((f) => f.label).join(", ") || "the highlighted fields"}.`);
      const first = bad.find((f) => f.type !== "hidden");
      if (first) document.querySelector(`#${formId} [name="${first.name}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setFormError(null);
    startSaving(async () => {
      let result;
      let sentFiles = files;
      for (let attempt = 1; ; attempt += 1) {
        try {
          result = await onSubmit(payload(sentFiles), reason.trim());
          // refused by the firewall on the way to the API (see reencodeImage): same picture re-encoded, twice at most
          if (result?.blocked && attempt < 3) {
            const again = await reencodedFiles(files, attempt === 1 ? 0.92 : 0.86);
            if (again) {
              sentFiles = again;
              continue;
            }
          }
          break;
        } catch (error) {
          // The admin was deployed again while this form was open: this page's save no longer exists on the server.
          // Keep what was typed, reload onto the new version; opening this record's form again fills it back in.
          if (unstable_isUnrecognizedActionError(error)) {
            const kept = keepDraft(storeKey, values);
            const pickedFile = Object.values(files).some(Boolean);
            setFormError(
              kept
                ? `The admin panel was just updated, so this page is reloading. Nothing was saved yet: open this record's Edit again and your changes will be filled back in, then press Save.${pickedFile ? " Pick the file again." : ""}`
                : "The admin panel was just updated. Nothing was saved: copy your changes, reload the page and save again.",
            );
            if (kept) setTimeout(() => window.location.reload(), 2500);
            return;
          }
          // A photo refused by the firewall (see reencodeImage): send the same picture re-encoded, twice at most.
          if (attempt < 3) {
            const again = await reencodedFiles(files, attempt === 1 ? 0.92 : 0.86);
            if (again) {
              sentFiles = again;
              continue;
            }
          }
          // A network drop (or the admin restarting during a deploy): try once more before giving up.
          if (attempt < 2) {
            await wait(1500);
            continue;
          }
          // the browser's own reason ("Failed to fetch", "An unexpected response was received from the server"…)
          // shown and logged, so a failure that keeps happening can be traced
          console.error("[record form] save failed", error);
          const why = String(error?.message ?? "").slice(0, 120);
          const withImage = Object.values(files).some(Boolean);
          result = {
            ok: false,
            message: withImage
              ? `Could not save, nothing was saved. The image was probably refused by the website's firewall: save it in another format (e.g. JPG ↔ PNG) or crop it slightly, pick it again and press Save.${why ? ` (Details: ${why})` : ""}`
              : `Could not reach the server, nothing was saved. Your form is kept — check your connection and press Save again.${why ? ` (Details: ${why})` : ""}`,
          };
          break;
        }
      }
      if (result?.ok) return;
      setFormError(result?.message || "Could not save.");
      if (result?.fieldErrors) setErrors(result.fieldErrors);
    });
  };

  const formId = "record-form";
  // Centred popup (bottom sheet on phones) rather than a side drawer.
  return (
    <Dialog
      size="lg"
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <>
          {formError && <p className="mr-auto min-w-0 truncate text-sm text-danger-ink" title={formError}>{formError}</p>}
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" form={formId} loading={saving}>
            Save
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-4" noValidate>
        {formError && <Notice tone="danger">{formError}</Notice>}
        {restored && !formError && <Notice tone="info">Your unsaved changes from before the page reloaded are filled back in. Check them and press Save.</Notice>}
        {fields.map((field) => {
          if (field.type === "hidden") return null;
          const options = optionSets[field.name] ?? field.options ?? [];
          const notice = field === lookupField ? <LookupNotice key={`${field.name}-lookup`} state={lookup.state} fields={fields} /> : null;
          return [
            <Field key={field.name} label={field.label} required={field.required} error={errors[field.name]} hint={field.hint}>
              {({ id, invalid, describedBy }) => {
                const common = { id, name: field.name, value: values[field.name], "aria-invalid": invalid || undefined, "aria-describedby": describedBy };
                if (field.type === "select") return <Select {...common} options={options} placeholder="Select…" onChange={(e) => set(field.name, e.target.value)} />;
                if (field.type === "multiselect")
                  return (
                    <select
                      {...common}
                      multiple
                      size={Math.min(8, Math.max(3, options.length))}
                      className="w-full rounded-lg border border-line bg-surface px-2 py-1 text-sm"
                      onChange={(e) => set(field.name, [...e.target.selectedOptions].map((o) => o.value))}
                    >
                      {options.map((o) => {
                        const value = typeof o === "object" ? String(o.value) : String(o);
                        return (
                          <option key={value} value={value}>
                            {typeof o === "object" ? o.label : o}
                          </option>
                        );
                      })}
                    </select>
                  );
                if (field.type === "textarea") return <Textarea {...common} rows={field.rows ?? 4} maxLength={field.maxLength} onChange={(e) => set(field.name, e.target.value)} />;
                if (field.type === "html") return <ProductHtmlEditor value={values[field.name]} onChange={(html) => set(field.name, html)} />;
                if (field.type === "checkbox") return <Checkbox id={id} label={field.checkboxLabel ?? field.label} checked={values[field.name] === "1"} onChange={(e) => set(field.name, e.target.checked ? "1" : "")} />;
                if (field.type === "color") return <Input {...common} type="color" className="h-9 w-20 p-1" onChange={(e) => set(field.name, e.target.value)} />;
                if (field.type === "file")
                  return (
                    <div className="space-y-2">
                      {record?.[field.name] && field.accept?.startsWith("image") ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={record[field.name]} alt="" className="h-16 w-auto rounded border border-line object-contain" />
                      ) : record?.[field.name] ? (
                        <a href={record[field.name]} target="_blank" rel="noopener noreferrer" className="text-xs text-brand-700 hover:underline">Current file</a>
                      ) : null}
                      <FileInput
                        id={id}
                        accept={field.accept}
                        maxBytes={field.maxBytes}
                        hint={record?.[field.name] ? "Leave empty to keep the current file." : undefined}
                        aria-describedby={describedBy}
                        onChange={(e) => pickFile(field, e.target.files?.[0])}
                      />
                    </div>
                  );
                return (
                  <div className="space-y-1.5">
                    <Input
                      {...common}
                      type={field.type === "number" ? "number" : field.type === "date" ? "date" : field.type === "datetime" ? "datetime-local" : field.type === "month" ? "month" : field.type === "email" ? "email" : field.type === "password" ? "password" : "text"}
                      inputMode={field.type === "number" ? "decimal" : undefined}
                      min={field.min}
                      max={field.max}
                      step={field.type === "number" ? "any" : undefined}
                      maxLength={field.maxLength}
                      onChange={(e) => set(field.name, e.target.value)}
                      onBlur={
                        field.slugFrom
                          ? (e) => {
                              const raw = String(e.target.value ?? "").trim();
                              if (!raw && values[field.slugFrom]) {
                                setManualSlugs((m) => ({ ...m, [field.name]: false }));
                                setValues((v) => ({ ...v, [field.name]: smartSlugify(v[field.slugFrom], field.maxLength ?? 75) }));
                              } else if (raw) {
                                setValues((v) => ({ ...v, [field.name]: slugify(raw).slice(0, field.maxLength ?? 200) }));
                              }
                            }
                          : undefined
                      }
                    />
                    {field.permalinkBase && (
                      <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-line bg-surface-muted px-2.5 py-1.5 text-xs text-ink-muted">
                        <span className="font-medium text-ink-soft">Permalink:</span>
                        <span className="min-w-0 truncate font-mono text-brand-700">
                          {field.permalinkBase}
                          {values[field.name] || "your-slug"}
                        </span>
                      </div>
                    )}
                  </div>
                );
              }}
            </Field>,
            notice,
          ];
        })}
        {requireReason && (
          <Field label="Reason for change (saved in the audit log)" required error={errors.__reason}>
            {({ id, invalid, describedBy }) => (
              <Textarea id={id} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={invalid || undefined} aria-describedby={describedBy} />
            )}
          </Field>
        )}
      </form>
    </Dialog>
  );
}
