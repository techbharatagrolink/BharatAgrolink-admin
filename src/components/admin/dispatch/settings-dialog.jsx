"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { dispatchAction } from "@/lib/actions/admin/dispatch";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const TIMES = [["workStart", "Working day starts"], ["workEnd", "Working day ends"], ["dailyCutoff", "Daily dispatch cut-off"]];
const NUMBERS = [
  ["reviewMinutes", "Review an order within (working minutes)"],
  ["manifestMinutes", "Create the manifest within (working minutes)"],
  ["pickupGraceMinutes", "Pickup counts as missed after (minutes)"],
  ["escalateManagerMinutes", "Escalate to manager after (working minutes)"],
  ["escalateSeniorMinutes", "Escalate to senior management after (working minutes)"],
  ["leaveNoticeHours", "Leave notice (hours)"],
  ["appealDays", "Time to appeal a penalty (days)"],
  ["refundAgingDays", "Courier refund is late after (days)"],
];
const windowsText = (w) => Object.entries(w ?? {}).map(([id, v]) => `${id} ${v.end}`).join("\n");

/** Working hours, holidays and deadlines used by every dispatch control screen. */
export function SettingsButton({ settings }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { notify } = useToast();
  const router = useRouter();
  const set = (k, value) => setV((c) => ({ ...c, [k]: value }));

  async function submit(event) {
    event.preventDefault();
    const holidays = v.holidays.split(/[\s,]+/).filter(Boolean);
    const lines = v.windows.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => l.split(/\s+/));
    if (lines.some((l) => l.length !== 2 || !/^\d{2}:\d{2}$/.test(l[1]))) return setError("Write each seller pickup time as: seller ID, space, time (for example WkowfY5mtZ 16:00).");
    setBusy(true);
    setError("");
    const body = { offDays: v.offDays, holidays, sellerWindows: Object.fromEntries(lines.map(([id, end]) => [id, { end }])) };
    for (const [k] of TIMES) body[k] = v[k];
    for (const [k] of NUMBERS) body[k] = Number(v[k]);
    const result = await dispatchAction("settings.save", {}, body);
    setBusy(false);
    if (!result.ok) return setError(result.message);
    setOpen(false);
    notify({ message: "Settings saved" });
    router.refresh();
  }

  return (
    <>
      <Button onClick={() => { setV({ ...settings, holidays: settings.holidays.join("\n"), windows: windowsText(settings.sellerWindows) }); setError(""); setOpen(true); }}>Deadlines</Button>
      <Dialog open={open} onClose={() => !busy && setOpen(false)} size="lg" title="Working hours and deadlines" description="Used for every new deadline from the moment you save." footer={<><Button onClick={() => setOpen(false)} disabled={busy}>Cancel</Button><Button type="submit" form="dispatch-settings" variant="primary" loading={busy}>Save</Button></>}>
        {v ? (
          <form id="dispatch-settings" onSubmit={submit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">{TIMES.map(([k, label]) => <Field key={k} label={label}>{({ id }) => <Input id={id} type="time" required value={v[k]} onChange={(e) => set(k, e.target.value)} />}</Field>)}</div>
            <div className="grid gap-4 sm:grid-cols-2">{NUMBERS.map(([k, label]) => <Field key={k} label={label}>{({ id }) => <Input id={id} type="number" min={0} required value={v[k]} onChange={(e) => set(k, e.target.value)} />}</Field>)}</div>
            <fieldset>
              <legend className="mb-2 text-label font-medium text-ink-soft">Weekly off</legend>
              <div className="flex flex-wrap gap-4">{DAYS.map((d, i) => <Checkbox key={d} label={d} checked={v.offDays.includes(i)} onChange={(e) => set("offDays", e.target.checked ? [...v.offDays, i] : v.offDays.filter((x) => x !== i))} />)}</div>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Holidays" hint="One date per line, like 2027-01-26">{({ id }) => <Textarea id={id} rows={4} value={v.holidays} onChange={(e) => set("holidays", e.target.value)} />}</Field>
              <Field label="Seller pickup closing times" hint="Only for sellers with their own time. One per line: seller ID, space, time">{({ id }) => <Textarea id={id} rows={4} value={v.windows} onChange={(e) => set("windows", e.target.value)} />}</Field>
            </div>
            {error ? <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-ink">{error}</p> : null}
          </form>
        ) : null}
      </Dialog>
    </>
  );
}
