"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarClock, MessageSquareText, Phone, PhoneCall, RotateCw, UserRound, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { crmLeadTimelineAction } from "@/lib/actions/admin/crm-sheet";
import { LeadTimeline, StatusBadge, dayLabel, timeLabel, todayIst } from "@/components/admin/crm/lead-timeline";
import { LeadEditButton } from "@/components/admin/crm/lead-edit-modal";
import { CreateOrderButton } from "@/components/admin/orders/create-order-dialog";
import { cn } from "@/lib/utils";

/*
 * The lead clicked on the CRM lead sheet, in the right panel (API GET /admin/crm/leads/:id/timeline):
 *   header      name, code, mobile (tap to call), status, priority; Edit lead, Create order (filled from the lead,
 *               for staff who may create orders) and Profile buttons
 *   key facts   assigned agent, last contacted (agent + when), next follow-up, calls
 *   last talk   the latest discussion, with who and when
 *   timeline    the same vertical timeline as the Edit lead pop-up (LeadTimeline)
 * Entries without an agent (automatic ones) show the assigned agent, never "System".
 */

const daysAgo = (ymd) => {
  if (!ymd) return null;
  const ms = Date.parse(`${todayIst()}T00:00:00Z`) - Date.parse(`${ymd}T00:00:00Z`);
  return Math.round(ms / 86400000);
};
const ago = (at) => {
  if (!at) return "";
  const n = daysAgo(at.slice(0, 10));
  const t = timeLabel(at);
  if (n === 0) return `Today${t ? `, ${t}` : ""}`;
  if (n === 1) return `Yesterday${t ? `, ${t}` : ""}`;
  if (n > 1 && n < 7) return `${n} days ago`;
  return dayLabel(at.slice(0, 10));
};

function Fact({ icon: Icon, label, value, sub, tone }) {
  return (
    <div className="min-w-0 rounded-lg border border-line bg-surface px-2.5 py-2">
      <p className="flex items-center gap-1 text-micro font-semibold tracking-wide text-ink-muted uppercase">
        <Icon className="size-3" aria-hidden />
        {label}
      </p>
      <p className={cn("mt-0.5 truncate text-sm font-semibold", tone === "danger" ? "text-danger-ink" : tone === "warning" ? "text-warning-ink" : "text-ink")} title={value}>
        {value}
      </p>
      {sub && <p className="truncate text-xs text-ink-muted" title={sub}>{sub}</p>}
    </div>
  );
}

export function CrmLeadPanel({ leadId, onBack, onOpenProfile, canOrder = false }) {
  const [state, setState] = useState({ loading: true, data: null, error: "" });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    const res = await crmLeadTimelineAction(leadId);
    setState((s) => (res?.ok ? { loading: false, data: res.data, error: "" } : { loading: false, data: s.data, error: res?.message || "Could not load the lead." }));
  }, [leadId]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    return () => clearTimeout(first);
  }, [load]);

  const d = state.data;
  const lead = d?.lead;
  const last = d?.lastContact;
  const entries = (d?.timeline ?? []).map((e) => (e.agent || e.type === "created" ? e : { ...e, assignedAgent: lead?.assignedAgent }));
  const follow = lead?.nextFollowUp;
  const followIn = daysAgo(follow);
  const initials = (lead?.name ?? "?").split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* header */}
      <div className="border-b border-line bg-surface p-3">
        <div className="flex items-start gap-2.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-600/10 text-sm font-bold text-brand-700" aria-hidden>
            {lead ? initials : ""}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold text-ink">{lead?.name ?? (state.loading ? "Loading…" : "Lead")}</p>
            {lead && (
              <p className="flex flex-wrap items-center gap-x-2 text-xs text-ink-muted tabular">
                <span>{lead.code}</span>
                {lead.mobile && (
                  <a href={`tel:${lead.mobile}`} className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">
                    <Phone className="size-3" aria-hidden />
                    {lead.mobile}
                  </a>
                )}
              </p>
            )}
          </div>
          <button type="button" onClick={onBack} className="grid size-8 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink" aria-label="Close and show team activity" title="Back to team activity">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        {lead && (
          <>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <StatusBadge status={lead.status} />
              {lead.priority && <Badge tone={lead.priority === "Hot" ? "danger" : lead.priority === "Cold" ? "info" : "warning"}>{lead.priority}</Badge>}
              {lead.crop && <Badge tone="neutral">{lead.crop}</Badge>}
              {lead.location && <span className="truncate text-xs text-ink-muted" title={lead.location}>{lead.location}</span>}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <LeadEditButton leadId={lead.id} size="sm" variant="primary" onSaved={load} />
              {canOrder && lead.code && <CreateOrderButton leadCode={lead.code} primary={false} />}
              <button type="button" onClick={() => onOpenProfile(lead.id)} className="inline-flex h-8 items-center rounded-lg border border-line-strong px-3 text-sm font-medium text-ink-soft hover:bg-surface-muted hover:text-ink">
                Profile
              </button>
              <button type="button" onClick={load} disabled={state.loading} className="ml-auto grid size-8 place-items-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink disabled:opacity-60" aria-label="Reload lead">
                <RotateCw className={cn("size-4", state.loading && "animate-spin")} aria-hidden />
              </button>
            </div>
          </>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto bg-surface-muted/40">
        {state.error && <p className="m-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-ink">{state.error}</p>}
        {!d && state.loading && <p className="py-10 text-center text-sm text-ink-muted">Loading lead…</p>}

        {lead && (
          <>
            {/* key facts */}
            <div className="grid grid-cols-2 gap-2 p-3">
              <Fact icon={UserRound} label="Assigned agent" value={lead.assignedAgent || "Not assigned"} tone={lead.assignedAgent ? undefined : "warning"} />
              <Fact icon={PhoneCall} label="Last contacted" value={last ? last.agent : "Not yet"} sub={last ? ago(last.at) : "No agent has called yet"} tone={last ? undefined : "warning"} />
              <Fact
                icon={CalendarClock}
                label="Next follow-up"
                value={follow ? dayLabel(follow) : "Not set"}
                sub={follow ? (followIn > 0 ? `Overdue by ${followIn} day${followIn === 1 ? "" : "s"}` : followIn === 0 ? "Today" : `In ${-followIn} day${followIn === -1 ? "" : "s"}`) : ""}
                tone={follow && followIn > 0 ? "danger" : follow && followIn === 0 ? "warning" : undefined}
              />
              <Fact icon={Phone} label="Calls" value={`${lead.callAttempts} attempt${lead.callAttempts === 1 ? "" : "s"}`} sub={lead.lastCallDate ? `Last ${dayLabel(lead.lastCallDate)}` : ""} />
            </div>

            {/* last discussion */}
            {(last?.note || lead.lastDiscussion) && (
              <div className="mx-3 mb-1 rounded-lg border-l-4 border-success-ink bg-surface px-3 py-2">
                <p className="flex items-center gap-1 text-micro font-semibold tracking-wide text-ink-muted uppercase">
                  <MessageSquareText className="size-3" aria-hidden />
                  Last discussion
                </p>
                <p className="mt-1 text-sm break-words whitespace-pre-line text-ink">{last?.note || lead.lastDiscussion}</p>
                {last && (
                  <p className="mt-1 text-xs text-ink-muted">
                    {last.agent} · {ago(last.at)}
                    {last.reason && ` · ${last.reason}`}
                  </p>
                )}
              </div>
            )}

            {/* the same timeline as the Edit lead pop-up */}
            <LeadTimeline key={entries[0]?.id ?? "empty"} entries={entries} bare className="mt-2 border-t border-line" />
          </>
        )}
      </div>
    </div>
  );
}
