"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { dispatchAction, uploadDispatchFile } from "@/lib/actions/admin/dispatch";

const initial = (fields) => Object.fromEntries(fields.map((f) => [f.name, f.defaultValue ?? (f.type === "checkbox" ? false : "")]));

/**
 * One step of a workflow: a button that opens a small form (or a plain confirmation) and runs one server action.
 * Everything is a plain value, so server components can place it:
 *   <Step action="leave.decide" params={{ id }} fixed={{ decision: "approved" }} label="Approve" title="Approve leave" fields={[…]} done="Leave approved" />
 * fields: { name, label, type: text|textarea|number|date|datetime-local|time|select|checkbox|file|files, required, options, hint, defaultValue, placeholder }
 * nest: field names that go into the body as they are; empty optional fields are left out.
 */
export function Step({ action, params, fixed, label, title, description, fields = [], confirmLabel, done = "Saved", variant = "secondary", size = "sm", disabled = false, icon }) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(() => initial(fields));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, startTransition] = useTransition();
  const { notify } = useToast();
  const router = useRouter();
  const working = busy || pending;

  const set = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setError("");
  };
  const show = () => {
    setValues(initial(fields));
    setError("");
    setOpen(true);
  };

  async function upload(file) {
    const data = new FormData();
    data.append("file", file);
    const result = await uploadDispatchFile(data);
    if (!result.ok) throw new Error(result.message);
    return result.url;
  }

  async function submit(event) {
    event.preventDefault();
    const missing = fields.find((f) => f.required && (f.type === "checkbox" ? !values[f.name] : f.type === "files" ? !values[f.name]?.length : !values[f.name] || !String(values[f.name]).trim()));
    if (missing) return setError(missing.type === "checkbox" ? `Please tick: ${missing.label}` : `${missing.label} is required.`);
    setBusy(true);
    setError("");
    try {
      const body = { ...fixed };
      for (const f of fields) {
        const v = values[f.name];
        if (f.type === "checkbox") body[f.name] = Boolean(v);
        else if (f.type === "file") {
          if (v instanceof File) body[f.name] = await upload(v);
        } else if (f.type === "files") {
          const urls = [...(f.keep ?? [])];
          for (const file of v || []) urls.push(await upload(file));
          body[f.name] = urls;
        } else if (v !== "" && v != null) body[f.name] = f.type === "number" ? Number(v) : v;
        else if (f.sendEmpty) body[f.name] = "";
      }
      const result = await dispatchAction(action, params, body);
      if (!result.ok) return setError(result.message);
      setOpen(false);
      notify({ message: result.message || done, tone: result.accepted === false ? "error" : "success" });
      startTransition(() => router.refresh());
    } catch (err) {
      setError(err?.message || "This could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const formId = `step-${action.replace(".", "-")}-${label.replace(/\W+/g, "-")}`;
  return (
    <>
      <Button variant={variant} size={size} disabled={disabled} loading={pending} onClick={show}>
        {icon}
        {label}
      </Button>
      <Dialog
        open={open}
        onClose={() => !working && setOpen(false)}
        title={title ?? label}
        description={description}
        footer={
          <>
            <Button onClick={() => setOpen(false)} disabled={working}>
              Cancel
            </Button>
            <Button type="submit" form={formId} variant={variant === "danger-outline" || variant === "danger" ? "danger" : "primary"} loading={busy}>
              {confirmLabel ?? label}
            </Button>
          </>
        }
      >
        <form id={formId} onSubmit={submit} className="space-y-4" noValidate>
          {fields.map((f) =>
            f.type === "checkbox" ? (
              <Checkbox key={f.name} name={f.name} label={f.label} checked={Boolean(values[f.name])} onChange={(e) => set(f.name, e.target.checked)} />
            ) : (
              <Field key={f.name} label={f.label} hint={f.hint} required={f.required}>
                {({ id }) => <Control id={id} field={f} value={values[f.name]} onChange={(v) => set(f.name, v)} />}
              </Field>
            ),
          )}
          {!fields.length && !description ? <p className="text-sm text-ink-soft">Please confirm this step.</p> : null}
          {error ? (
            <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-ink">
              {error}
            </p>
          ) : null}
        </form>
      </Dialog>
    </>
  );
}

function Control({ id, field: f, value, onChange }) {
  if (f.type === "textarea") return <Textarea id={id} name={f.name} value={value} maxLength={f.maxLength ?? 1000} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />;
  if (f.type === "select") return <Select id={id} name={f.name} value={value} options={f.options} placeholder={f.placeholder ?? "Choose"} onChange={(e) => onChange(e.target.value)} />;
  if (f.type === "file" || f.type === "files")
    return (
      <input
        id={id}
        type="file"
        accept="application/pdf,image/jpeg,image/png"
        multiple={f.type === "files"}
        onChange={(e) => onChange(f.type === "files" ? [...e.target.files].slice(0, 5) : (e.target.files[0] ?? ""))}
        className="block w-full text-sm text-ink-soft file:mr-3 file:h-9 file:cursor-pointer file:rounded-md file:border file:border-line-strong file:bg-surface file:px-3 file:text-sm file:font-medium file:text-ink"
      />
    );
  return <Input id={id} name={f.name} type={f.type ?? "text"} value={value} step={f.type === "number" ? "0.01" : undefined} min={f.type === "number" ? 0 : undefined} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />;
}
