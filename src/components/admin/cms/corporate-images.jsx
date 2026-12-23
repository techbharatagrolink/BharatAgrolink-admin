"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ImageOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { FileInput } from "@/components/ui/file-input";
import { Field, Input, Select } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { resetCorporateImageAction, saveCorporateImageAction } from "@/lib/actions/admin/corporate-site";

const MAX = 15 * 1024 * 1024;
// Which part of the photo stays in view when a frame crops it (phones show banners and cards in other shapes than desktops).
// Same values as FOCUS in the API (corporate-images.service.js) and the site's src/lib/image-focus.js.
const FOCUS = [
  { value: "center", label: "Centre", position: "50% 50%" },
  { value: "top", label: "Top (faces, heads)", position: "50% 20%" },
  { value: "bottom", label: "Bottom", position: "50% 80%" },
  { value: "left", label: "Left", position: "25% 50%" },
  { value: "right", label: "Right", position: "75% 50%" },
];
const focusPosition = (focus) => (FOCUS.find((f) => f.value === focus) ?? FOCUS[0]).position;
const focusLabel = (focus) => (FOCUS.find((f) => f.value === focus) ?? FOCUS[0]).label;
const when = (iso) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

/** CMS > Corporate Page: one card per image slot of the corporate site. */
export function CorporateImages({ slots = [], perms = {}, siteUrl = "" }) {
  const [editing, setEditing] = useState(null);
  const [resetting, setResetting] = useState(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const { notify } = useToast();

  async function reset() {
    // Optional chaining: the React Compiler reads this dependency while rendering, when nothing is being reset yet.
    const key = resetting?.key;
    if (!key) return;
    setBusy(true);
    const result = await resetCorporateImageAction(key);
    setBusy(false);
    notify({ message: result?.ok ? result.data?.message || "Reset." : result?.message || "Could not reset.", tone: result?.ok ? "success" : "error" });
    if (result?.ok) {
      setResetting(null);
      router.refresh();
    }
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {slots.map((slot) => (
          <Card key={slot.key}>
            <div className="aspect-[16/9] overflow-hidden rounded-t-lg bg-surface-muted">
              <SlotPreview slot={slot} siteUrl={siteUrl} />
            </div>
            <CardBody className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-ink">{slot.label}</p>
                  <p className="text-small text-ink-muted">{slot.usedOn}</p>
                </div>
                <Badge tone={slot.image ? "success" : "warning"}>{slot.image ? "In admin" : "Not in admin"}</Badge>
              </div>
              <p className="text-small text-ink-muted">
                Recommended {slot.size} px{slot.image ? ` · Focus: ${focusLabel(slot.focus)}` : ""}
              </p>
              {slot.updatedAt ? (
                <p className="text-small text-ink-muted">
                  Changed {when(slot.updatedAt)}
                  {slot.updatedBy ? ` by ${slot.updatedBy}` : ""}
                </p>
              ) : null}
              <div className="flex gap-2 pt-1">
                {perms.edit ? (
                  <Button size="sm" variant="primary" onClick={() => setEditing(slot)}>
                    {slot.image ? "Replace" : "Upload"}
                  </Button>
                ) : null}
                {perms.reset && slot.image ? (
                  <Button size="sm" variant="outline" onClick={() => setResetting(slot)}>
                    Remove
                  </Button>
                ) : null}
              </div>
            </CardBody>
          </Card>
        ))}
      </div>

      {editing ? <EditImage slot={editing} onClose={() => setEditing(null)} /> : null}

      <ConfirmDialog
        open={Boolean(resetting)}
        onClose={() => setResetting(null)}
        onConfirm={reset}
        loading={busy}
        title={`Reset "${resetting?.label ?? ""}"?`}
        description="The photo is removed from the admin and the corporate website falls back to its built-in copy for this spot."
        confirmLabel="Reset"
      />
    </>
  );
}

/** The photo stored in the admin, else the site's built-in copy loaded from the corporate site itself; a placeholder if that cannot load. */
function SlotPreview({ slot, siteUrl }) {
  const [failed, setFailed] = useState(false);
  const src = slot.image || (siteUrl && slot.defaultPath ? `${siteUrl}${slot.defaultPath}` : "");
  if (!src || failed)
    return (
      <div className="flex size-full flex-col items-center justify-center gap-1 text-ink-muted">
        <ImageOff className="size-6" aria-hidden />
        <span className="text-small">Not in the admin yet: upload a photo</span>
      </div>
    );
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={slot.alt || slot.label} className="size-full object-cover" style={{ objectPosition: focusPosition(slot.focus) }} loading="lazy" onError={() => setFailed(true)} />;
}

function EditImage({ slot, onClose }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const { notify } = useToast();

  async function submit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("key", slot.key);
    const file = formData.get("image");
    if (!slot.image && !(file && file.size)) {
      notify({ message: "Choose an image to upload.", tone: "error" });
      return;
    }
    setBusy(true);
    const result = await saveCorporateImageAction(formData);
    setBusy(false);
    notify({ message: result?.ok ? result.data?.message || "Saved." : result?.message || "Could not save the image.", tone: result?.ok ? "success" : "error" });
    if (result?.ok) {
      onClose();
      router.refresh();
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`${slot.image ? "Replace" : "Upload"}: ${slot.label}`}
      description={slot.usedOn}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="corporate-image-form" loading={busy}>
            Save
          </Button>
        </>
      }
    >
      <form id="corporate-image-form" className="space-y-4" onSubmit={submit}>
        <Field label="Image" hint={`JPG, PNG or WebP. Recommended ${slot.size} px.${slot.image ? " Leave empty to keep the current image." : ""}`} required={!slot.image}>
          <FileInput name="image" accept="image/jpeg,image/png,image/webp" maxBytes={MAX} />
        </Field>
        <Field label="Description (alt text)" hint="What the photo shows. Read by Google and screen readers.">
          <Input name="alt" defaultValue={slot.alt} maxLength={200} placeholder="e.g. Farmer checking a wheat field at sunrise" />
        </Field>
        <Field label="Focus" hint="The part of the photo that always stays in view. Phones, tablets and desktops show this photo in different shapes, so the edges may be trimmed; pick Top for group photos and faces.">
          <Select name="focus" defaultValue={slot.focus || "center"} options={FOCUS.map(({ value, label }) => ({ value, label }))} />
        </Field>
      </form>
    </Dialog>
  );
}
