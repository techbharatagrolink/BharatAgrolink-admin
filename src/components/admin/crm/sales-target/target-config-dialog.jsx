"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import {
  addCalendarDayAction,
  removeCalendarDayAction,
  saveAgentTargetAction,
  saveRoleTargetAction,
  salesTargetConfigAction,
} from "@/lib/actions/admin/sales-targets";
import { dayLabel, monthLabel, rupees } from "./target-format";

/*
 * Target settings for Sales Target Management editors (and super admins): one agent's daily base for this
 * month, the role defaults, and the working calendar (holidays, leave, extra working days). Every change needs a
 * reason and is kept in the audit log; past days and months cannot be changed (the API refuses them too).
 */

const KIND_OPTIONS = [
  { value: "HOLIDAY", label: "Holiday (no target)" },
  { value: "LEAVE", label: "Approved leave (one agent)" },
  { value: "WORKING_DAY", label: "Extra working day" },
];

function nextMonth(month) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function TargetConfigDialog({ open, onClose, summary, onSaved }) {
  return (
    <Dialog open={open} onClose={onClose} size="lg" title="Sales target settings" description="The daily target is fixed per working day; the monthly target is the daily target × working days.">
      {open && <ConfigBody summary={summary} onSaved={onSaved} />}
    </Dialog>
  );
}

function ConfigBody({ summary, onSaved }) {
  const { notify } = useToast();
  const [config, setConfig] = useState({ loading: true });
  const [attempt, setAttempt] = useState(0);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState("");
  const [agentBase, setAgentBase] = useState(String(summary.baseDaily ?? ""));
  const [roleForm, setRoleForm] = useState({ roleKey: "sales_intern", baseDailyTarget: "", fromMonth: summary.month });
  const [dayForm, setDayForm] = useState({ date: "", kind: "HOLIDAY", scope: "everyone", note: "" });

  useEffect(() => {
    let live = true;
    salesTargetConfigAction().then((r) => {
      if (live) setConfig(r.ok ? { data: r.data } : { error: r.message });
    });
    return () => {
      live = false;
    };
  }, [attempt]);

  const reasonOk = reason.trim().length >= 5;

  async function act(key, fn, success) {
    if (!reasonOk) {
      notify({ message: "Write a reason first (at least 5 characters). It is kept in the audit log.", tone: "error" });
      return;
    }
    setBusy(key);
    const r = await fn();
    setBusy("");
    if (!r.ok) {
      notify({ message: r.message || "Could not save.", tone: "error" });
      return;
    }
    notify({ message: success, tone: "success" });
    setReason("");
    setAttempt((n) => n + 1);
    onSaved?.();
  }

  const agent = summary.agent;
  const months = [summary.month, nextMonth(summary.month)];

  return (
    <div className="space-y-5">
      <Field label="Reason for the change" required hint="Required for every change below; shown in the agent's adjustment history.">
        {({ id }) => <Textarea id={id} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="e.g. Approved by sales head on 21 Dec" />}
      </Field>

      <section className="space-y-2 rounded-lg border border-line p-3">
        <h3 className="text-sm font-semibold text-ink">
          {agent.name} · {monthLabel(summary.month)}
        </h3>
        <p className="text-xs text-ink-muted">
          Now {rupees(summary.baseDaily)} a working day × {summary.workingDays} working days = {rupees(summary.monthlyTarget)}
          {summary.targetSource === "OVERRIDE" ? " (set for this agent)" : " (role default)"}. Closed days keep their targets; today&apos;s target is worked out again.
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Daily target (₹)" className="w-40" hint={Number(agentBase) > 0 ? `Month: ${rupees(Number(agentBase) * summary.workingDays)}` : undefined}>
            {({ id }) => <Input id={id} type="number" min="1" step="0.01" inputMode="decimal" value={agentBase} onChange={(e) => setAgentBase(e.target.value)} />}
          </Field>
          <Button
            variant="primary"
            size="sm"
            loading={busy === "agent"}
            onClick={() => act("agent", () => saveAgentTargetAction({ agentId: agent.id, month: summary.month, baseDailyTarget: agentBase, reason }), "Agent target saved.")}
          >
            Save for this agent
          </Button>
          {summary.targetSource === "OVERRIDE" && (
            <Button
              size="sm"
              loading={busy === "agent-reset"}
              onClick={() => act("agent-reset", () => saveAgentTargetAction({ agentId: agent.id, month: summary.month, baseDailyTarget: null, reason }), "Back to the role default.")}
            >
              Use role default
            </Button>
          )}
        </div>
      </section>

      {config.loading ? (
        <div className="space-y-2">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : config.error ? (
        <ErrorState title="Settings could not be loaded" description={config.error} onRetry={() => setAttempt((n) => n + 1)} className="py-6" />
      ) : (
        <>
          <section className="space-y-2 rounded-lg border border-line p-3">
            <h3 className="text-sm font-semibold text-ink">Role defaults</h3>
            <ul className="text-xs text-ink-muted">
              {config.data.roles.map((r) => (
                <li key={r.roleKey}>
                  {r.label}: {rupees(r.baseDaily)} a working day (× working days = monthly target)
                  {r.nextMonthBaseDaily !== r.baseDaily ? ` · from ${monthLabel(nextMonth(config.data.month))}: ${rupees(r.nextMonthBaseDaily)}` : ""}
                </li>
              ))}
            </ul>
            <div className="grid gap-2 sm:grid-cols-[1fr_8rem_10rem_auto] sm:items-end">
              <Field label="Role">
                {({ id }) => (
                  <Select id={id} value={roleForm.roleKey} onChange={(e) => setRoleForm((f) => ({ ...f, roleKey: e.target.value }))} options={config.data.roles.map((r) => ({ value: r.roleKey, label: r.label }))} />
                )}
              </Field>
              <Field label="Daily target (₹)">
                {({ id }) => <Input id={id} type="number" min="1" step="0.01" inputMode="decimal" value={roleForm.baseDailyTarget} onChange={(e) => setRoleForm((f) => ({ ...f, baseDailyTarget: e.target.value }))} />}
              </Field>
              <Field label="From">
                {({ id }) => <Select id={id} value={roleForm.fromMonth} onChange={(e) => setRoleForm((f) => ({ ...f, fromMonth: e.target.value }))} options={months.map((m) => ({ value: m, label: monthLabel(m) }))} />}
              </Field>
              <Button variant="primary" size="sm" loading={busy === "role"} onClick={() => act("role", () => saveRoleTargetAction({ ...roleForm, reason }), "Role default saved.")}>
                Save
              </Button>
            </div>
          </section>

          <section className="space-y-2 rounded-lg border border-line p-3">
            <h3 className="text-sm font-semibold text-ink">Working calendar</h3>
            <p className="text-xs text-ink-muted">Monday to Saturday are working days. A holiday or leave removes the day (the monthly target drops by one daily target); an extra working day adds one.</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[9rem_1fr_1fr_auto] lg:items-end">
              <Field label="Date">
                {({ id }) => <Input id={id} type="date" min={summary.today} value={dayForm.date} onChange={(e) => setDayForm((f) => ({ ...f, date: e.target.value }))} />}
              </Field>
              <Field label="Day">
                {({ id }) => <Select id={id} value={dayForm.kind} onChange={(e) => setDayForm((f) => ({ ...f, kind: e.target.value, scope: e.target.value === "LEAVE" ? "agent" : f.scope }))} options={KIND_OPTIONS} />}
              </Field>
              <Field label="For">
                {({ id }) => (
                  <Select
                    id={id}
                    value={dayForm.kind === "LEAVE" ? "agent" : dayForm.scope}
                    onChange={(e) => setDayForm((f) => ({ ...f, scope: e.target.value }))}
                    options={[
                      ...(dayForm.kind === "LEAVE" ? [] : [{ value: "everyone", label: "Every agent" }]),
                      { value: "agent", label: agent.name },
                    ]}
                  />
                )}
              </Field>
              <Button
                variant="primary"
                size="sm"
                loading={busy === "day"}
                onClick={() =>
                  act(
                    "day",
                    () =>
                      addCalendarDayAction({
                        date: dayForm.date,
                        kind: dayForm.kind,
                        agentId: dayForm.kind === "LEAVE" || dayForm.scope === "agent" ? agent.id : "",
                        note: dayForm.note,
                        reason,
                      }),
                    "Calendar updated.",
                  )
                }
              >
                Add day
              </Button>
            </div>
            <Field label="Note (optional)">
              {({ id }) => <Input id={id} value={dayForm.note} maxLength={255} onChange={(e) => setDayForm((f) => ({ ...f, note: e.target.value }))} placeholder="e.g. Republic Day" />}
            </Field>
            {config.data.calendar.length > 0 && (
              <ul className="divide-y divide-line rounded-lg border border-line text-sm">
                {config.data.calendar.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                    <span className="font-medium text-ink">{dayLabel(c.date)}</span>
                    <span className="text-xs text-ink-muted">
                      {KIND_OPTIONS.find((k) => k.value === c.kind)?.label.replace(/ \(.*\)$/, "") ?? c.kind} · {c.agentName ?? "Every agent"}
                      {c.note ? ` · ${c.note}` : ""}
                    </span>
                    {c.date >= summary.today && (
                      <Button size="xs" variant="danger-outline" className="ml-auto" loading={busy === `rm-${c.id}`} onClick={() => act(`rm-${c.id}`, () => removeCalendarDayAction({ id: c.id, reason }), "Calendar day removed.")}>
                        Remove
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
