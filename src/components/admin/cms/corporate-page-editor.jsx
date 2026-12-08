"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ExternalLink, ImageOff, ImagePlus, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { resetCorporatePageAction, saveCorporatePageAction, uploadCorporateCardImageAction } from "@/lib/actions/admin/corporate-site";

const MAX_IMAGE = 15 * 1024 * 1024;
const clone = (v) => JSON.parse(JSON.stringify(v ?? {}));
const when = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

/** An empty card for a list, from its field outline. */
function blankItem(list) {
  const item = {};
  for (const f of list.fields) item[f.key] = f.type === "select" ? f.options?.[0] ?? "" : "";
  if (list.fields.some((f) => f.type === "image")) item.imageKey = "";
  return item;
}

/**
 * Corporate Website > Page content > one page: every section's texts, and its cards (add, remove,
 * reorder, photo). The whole page is saved at once.
 *   page         { key, label, path, sections, content, customised, updatedAt, updatedBy } from the API
 *   slotPreview  { imageKey: url } to show the site's built-in photos on untouched cards
 *   siteUrl      where the corporate site runs (for "View page")
 */
export function CorporatePageEditor({ page, slotPreview = {}, siteUrl = "", canEdit = false, canReset = false }) {
  const [content, setContent] = useState(() => clone(page.content));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const router = useRouter();
  const { notify } = useToast();

  function update(fn) {
    setContent((prev) => {
      const next = clone(prev);
      fn(next);
      return next;
    });
    setDirty(true);
  }
  const setField = (section, key, value) => update((c) => ((c[section] ??= {})[key] = value));
  const setItem = (section, index, key, value) => update((c) => (c[section].items[index][key] = value));
  const move = (section, index, by) =>
    update((c) => {
      const items = c[section].items;
      const [it] = items.splice(index, 1);
      items.splice(index + by, 0, it);
    });
  const remove = (section, index) => update((c) => c[section].items.splice(index, 1));
  const add = (section, list) => update((c) => ((c[section] ??= {}).items ??= []).push(blankItem(list)));

  async function save() {
    setBusy(true);
    const result = await saveCorporatePageAction(page.key, content);
    setBusy(false);
    setErrors(result?.ok ? {} : result?.details?.fields ?? {});
    notify({ message: result?.ok ? result.data?.message || "Saved." : result?.message || "Could not save.", tone: result?.ok ? "success" : "error" });
    if (result?.ok) {
      setDirty(false);
      router.refresh();
    }
  }

  async function reset() {
    setBusy(true);
    const result = await resetCorporatePageAction(page.key);
    setBusy(false);
    notify({ message: result?.ok ? result.data?.message || "Reset." : result?.message || "Could not reset.", tone: result?.ok ? "success" : "error" });
    if (result?.ok) {
      setConfirmReset(false);
      window.location.reload();
    }
  }

  return (
    <div className="space-y-4 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-small text-ink-muted">
          {page.customised ? <Badge tone="success">Edited</Badge> : <Badge tone="neutral">Original text</Badge>}
          {page.updatedAt ? (
            <span>
              Last saved {when(page.updatedAt)}
              {page.updatedBy ? ` by ${page.updatedBy}` : ""}
            </span>
          ) : null}
        </div>
        <div className="flex gap-2">
          {siteUrl ? (
            <Button asChild variant="outline" size="sm">
              <a href={`${siteUrl}${page.path}`} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="size-4" aria-hidden /> View page
              </a>
            </Button>
          ) : null}
          {canReset && page.customised ? (
            <Button variant="outline" size="sm" onClick={() => setConfirmReset(true)} disabled={busy}>
              Reset to original
            </Button>
          ) : null}
        </div>
      </div>

      {page.sections.map((section) => {
        const value = content[section.key] ?? {};
        return (
          <Card key={section.key}>
            <CardHeader title={section.label} description={section.hint} />
            <CardBody className="space-y-4">
              {section.fields.length ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {section.fields.map((f) => (
                    <FieldInput
                      key={f.key}
                      field={f}
                      value={value[f.key]}
                      error={errors[`${section.key}.${f.key}`]}
                      disabled={!canEdit}
                      onChange={(v) => setField(section.key, f.key, v)}
                    />
                  ))}
                </div>
              ) : null}

              {section.list ? (
                <div className="space-y-3">
                  {errors[`${section.key}.items`] ? <p className="text-small text-danger-ink">{errors[`${section.key}.items`]}</p> : null}
                  {(value.items ?? []).map((item, index, items) => (
                    <div key={index} className="rounded-lg border border-line p-4">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <p className="text-small font-medium text-ink">
                          {section.list.label.charAt(0).toUpperCase() + section.list.label.slice(1)} {index + 1}
                          {item.title ? <span className="font-normal text-ink-muted"> · {item.title}</span> : null}
                        </p>
                        {canEdit ? (
                          <div className="flex gap-1">
                            <Button size="sm" variant="ghost" onClick={() => move(section.key, index, -1)} disabled={index === 0} aria-label="Move up">
                              <ArrowUp className="size-4" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => move(section.key, index, 1)} disabled={index === items.length - 1} aria-label="Move down">
                              <ArrowDown className="size-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => remove(section.key, index)}
                              disabled={items.length <= section.list.min}
                              aria-label="Remove"
                              title={items.length <= section.list.min ? `Keep at least ${section.list.min}` : "Remove"}
                            >
                              <Trash2 className="size-4 text-danger-ink" />
                            </Button>
                          </div>
                        ) : null}
                      </div>
                      <div className="grid gap-4 md:grid-cols-2">
                        {section.list.fields.map((f) =>
                          f.type === "image" ? (
                            <CardPhoto
                              key={f.key}
                              item={item}
                              preview={item.image || slotPreview[item.imageKey] || ""}
                              error={errors[`${section.key}.items.${index}.${f.key}`]}
                              disabled={!canEdit}
                              onChange={(url) => setItem(section.key, index, "image", url)}
                              onUseBuiltIn={() => setItem(section.key, index, "image", "")}
                            />
                          ) : (
                            <FieldInput
                              key={f.key}
                              field={f}
                              value={item[f.key]}
                              error={errors[`${section.key}.items.${index}.${f.key}`]}
                              disabled={!canEdit}
                              onChange={(v) => setItem(section.key, index, f.key, v)}
                            />
                          ),
                        )}
                      </div>
                    </div>
                  ))}
                  {canEdit ? (
                    <Button variant="outline" size="sm" onClick={() => add(section.key, section.list)} disabled={(value.items ?? []).length >= section.list.max}>
                      <Plus className="size-4" aria-hidden /> Add {section.list.label}
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </CardBody>
          </Card>
        );
      })}

      {canEdit ? (
        <div className="sticky bottom-0 z-10 -mx-1 flex items-center justify-end gap-3 rounded-lg border border-line bg-surface/95 px-4 py-3 shadow-lg backdrop-blur">
          <span className="text-small text-ink-muted">{dirty ? "Unsaved changes" : "All changes saved"}</span>
          <Button variant="primary" onClick={save} loading={busy} disabled={!dirty}>
            Save page
          </Button>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={reset}
        loading={busy}
        title={`Reset ${page.label} to the original text?`}
        description="All texts and cards on this page go back to the website's original content. Uploaded card photos are no longer used."
        confirmLabel="Reset"
      />
    </div>
  );
}

function FieldInput({ field, value, error, disabled, onChange }) {
  const v = value ?? "";
  const hint = field.max ? `${String(v).length}/${field.max}` : undefined;
  return (
    <Field label={field.label} required={field.required} error={error} hint={hint} className={field.type === "textarea" ? "md:col-span-2" : undefined}>
      {field.type === "textarea" ? (
        <Textarea rows={3} value={v} onChange={(e) => onChange(e.target.value)} disabled={disabled} maxLength={field.max} />
      ) : field.type === "select" ? (
        <Select value={v} onChange={(e) => onChange(e.target.value)} disabled={disabled} options={(field.options ?? []).map((o) => ({ value: o, label: o }))} />
      ) : (
        <Input value={v} onChange={(e) => onChange(e.target.value)} disabled={disabled} maxLength={field.max} />
      )}
    </Field>
  );
}

/** A card's photo: preview, upload a new one, or go back to the built-in one. */
function CardPhoto({ item, preview, error, disabled, onChange, onUseBuiltIn }) {
  const input = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [failed, setFailed] = useState(false);
  const { notify } = useToast();

  async function pick(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return notify({ message: "Only JPG, PNG or WebP images are allowed.", tone: "error" });
    if (file.size > MAX_IMAGE) return notify({ message: "The image must be 15 MB or smaller.", tone: "error" });
    const body = new FormData();
    body.append("image", file);
    setUploading(true);
    const result = await uploadCorporateCardImageAction(body);
    setUploading(false);
    if (!result?.ok || !result.data?.url) return notify({ message: result?.message || "Could not upload the photo.", tone: "error" });
    setFailed(false);
    onChange(result.data.url);
    notify({ message: "Photo uploaded. Save the page to use it.", tone: "success" });
  }

  return (
    <Field label="Photo" error={error} hint={item.image ? "Uploaded photo" : item.imageKey ? "The site's built-in photo" : "No photo yet: upload one"} className="md:col-span-2">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-24 w-40 items-center justify-center overflow-hidden rounded-md bg-surface-muted">
          {preview && !failed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt={item.title || "Card photo"} className="size-full object-cover" onError={() => setFailed(true)} />
          ) : (
            <ImageOff className="size-6 text-ink-muted" aria-hidden />
          )}
        </div>
        {!disabled ? (
          <div className="flex flex-wrap gap-2">
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pick} />
            <Button size="sm" variant="outline" onClick={() => input.current?.click()} loading={uploading}>
              <ImagePlus className="size-4" aria-hidden /> {item.image || item.imageKey ? "Change photo" : "Upload photo"}
            </Button>
            {item.image && item.imageKey ? (
              <Button size="sm" variant="ghost" onClick={onUseBuiltIn}>
                Use built-in photo
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </Field>
  );
}
