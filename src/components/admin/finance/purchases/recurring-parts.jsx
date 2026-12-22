"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { createRecurringAction, createRecurringNowAction, updateRecurringAction } from "@/lib/actions/admin/finance-purchases";

export const FREQUENCIES = [
  { value: "weekly", label: "Week(s)" },
  { value: "monthly", label: "Month(s)" },
  { value: "quarterly", label: "Quarter(s)" },
  { value: "yearly", label: "Year(s)" },
];

/** "Make Recurring" on a bill or expense page: saves a profile that copies this document on each next date. */
export function MakeRecurringButton({ kind, templateId, defaultName }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [v, setV] = useState({ name: defaultName ?? "", frequency: "monthly", every: "1", startDate: "", endDate: "" });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const save = () => start(async () => {
    setMessage("");
    if (v.name.trim().length < 2) return setMessage("Give it a name.");
    const r = await createRecurringAction({
      kind, templateId: Number(templateId), name: v.name.trim(), frequency: v.frequency, every: Number(v.every) || 1,
      ...(v.startDate ? { startDate: v.startDate } : {}), ...(v.endDate ? { endDate: v.endDate } : {}),
    });
    if (!r.ok) return setMessage(r.message);
    notify(`Recurring profile saved; next on ${String(r.data?.nextDate ?? "").slice(0, 10)}.`);
    setOpen(false);
    router.push("/admin/accounts/purchases/recurring");
  });
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}><Repeat className="size-4" aria-hidden /> Make Recurring</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Make this ${kind} recurring`}
        footer={(
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>Cancel</Button>
            <Button variant="primary" onClick={save} loading={pending}>Save</Button>
          </>
        )}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Profile name" required className="sm:col-span-2">
            <Input value={v.name} onChange={set("name")} maxLength={120} placeholder="e.g. Office rent" />
          </Field>
          <Field label="Repeat every">
            <Input type="number" min="1" max="24" value={v.every} onChange={set("every")} />
          </Field>
          <Field label="Period">
            <Select value={v.frequency} onChange={set("frequency")} options={FREQUENCIES} />
          </Field>
          <Field label="First new date" hint="Empty = one period after this document's date">
            <Input type="date" value={v.startDate} onChange={set("startDate")} />
          </Field>
          <Field label="Ends on" hint="Empty = never">
            <Input type="date" value={v.endDate} onChange={set("endDate")} />
          </Field>
        </div>
        <p className="mt-3 text-xs text-ink-muted">
          Nothing is posted on its own. On the next date the profile shows as due under Recurring Bills / Expenses; press Create there to make
          the copy (same provider, lines, accounts and GST), dated that day.
        </p>
        {message && <p className="mt-2 text-sm text-danger-ink">{message}</p>}
      </Dialog>
    </>
  );
}

/** Row actions on the recurring list: Create now, Stop / Resume. */
export function RecurringActions({ profile, canAdd, canEdit }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const run = (fn, ok) => start(async () => {
    const r = await fn();
    if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
    notify(ok(r.data));
    router.refresh();
  });
  return (
    <div className="flex justify-end gap-1">
      {profile.isActive && canAdd && (
        <Button size="xs" variant={profile.due ? "primary" : "secondary"} loading={pending}
          onClick={() => run(() => createRecurringNowAction(profile.id), (d) => `Created ${profile.kind} #${d?.id ?? ""}; next on ${String(d?.profile?.nextDate ?? "").slice(0, 10)}.`)}>
          Create {profile.kind}
        </Button>
      )}
      {canEdit && (
        <Button size="xs" variant="ghost" disabled={pending}
          onClick={() => run(() => updateRecurringAction(profile.id, { isActive: !profile.isActive }), () => (profile.isActive ? "Profile stopped." : "Profile resumed."))}>
          {profile.isActive ? "Stop" : "Resume"}
        </Button>
      )}
    </div>
  );
}
