"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch } from "@/components/ui/form";
import { Notice } from "@/components/ui/page";
import { useToast } from "@/components/ui/toast";
import { LANGUAGES } from "@/lib/content/admin/ai-agent";
import { aiSaveSettingsAction } from "@/lib/actions/admin/ai-agent";
import { when } from "./format";

const asBool = (v) => v === true || v === 1 || v === "1" || v === "true";

/** Calling settings from the agent (GET /settings). Super admins change them; everyone else reads them. */
export function AiSettingsForm({ settings, canManage }) {
  const router = useRouter();
  const { notify } = useToast();
  const initial = useMemo(() => Object.fromEntries(settings.map((s) => [s.key, s.type === "bool" ? asBool(s.value) : String(s.value ?? "")])), [settings]);
  const [values, setValues] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const changed = Object.fromEntries(
    Object.entries(values)
      .filter(([k, v]) => v !== initial[k])
      .map(([k, v]) => {
        const type = settings.find((s) => s.key === k)?.type;
        return [k, type === "int" ? Number(v) : v];
      }),
  );
  const dirty = Object.keys(changed).length > 0;
  const set = (key, value) => setValues((v) => ({ ...v, [key]: value }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const result = await aiSaveSettingsAction(changed);
    setBusy(false);
    if (!result.ok) return setError(result.message);
    notify("Settings saved.");
    router.refresh();
  };

  return (
    <form onSubmit={save} className="space-y-4 p-4">
      {!canManage && <Notice>Only a super admin can change these settings.</Notice>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {settings.map((s) => {
          const meta = s.updated_at ? `Changed ${when(s.updated_at)}${s.updated_by ? ` by staff #${s.updated_by}` : ""}` : null;
          if (s.type === "bool") {
            return (
              <div key={s.key} className="rounded-lg border border-line px-3 py-2.5">
                <Switch checked={values[s.key]} onChange={(v) => set(s.key, v)} disabled={!canManage} label={s.label} description={meta ?? undefined} />
              </div>
            );
          }
          return (
            <Field key={s.key} label={s.label} hint={[s.type === "int" && s.range ? `${s.range[0]}–${s.range[1]}` : null, meta].filter(Boolean).join(" · ") || undefined}>
              {({ id, describedBy }) => s.type === "enum" ? (
                <Select id={id} aria-describedby={describedBy} value={values[s.key]} onChange={(e) => set(s.key, e.target.value)} disabled={!canManage} options={(s.options ?? []).map((o) => ({ value: o, label: LANGUAGES[o] ?? o }))} />
              ) : (
                <Input
                  id={id}
                  aria-describedby={describedBy}
                  type={s.type === "time" ? "time" : s.type === "int" ? "number" : "text"}
                  min={s.type === "int" ? s.range?.[0] : undefined}
                  max={s.type === "int" ? s.range?.[1] : undefined}
                  value={values[s.key]}
                  onChange={(e) => set(s.key, e.target.value)}
                  disabled={!canManage}
                  required
                />
              )}
            </Field>
          );
        })}
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
      {canManage && (
        <div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={!dirty || busy} onClick={() => setValues(initial)}>
            Undo changes
          </Button>
          <Button type="submit" variant="primary" disabled={!dirty} loading={busy}>
            Save settings
          </Button>
        </div>
      )}
    </form>
  );
}
