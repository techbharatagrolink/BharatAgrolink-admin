"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Clock3, ExternalLink, MapPin, MessageSquareText, Phone, PhoneCall, Sprout, UserRound, UsersRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { crmLeadTimelineAction } from "@/lib/actions/admin/crm-sheet";
import { FollowUp, LeadTimeline, StatusBadge, dayLabel, timeLabel } from "@/components/admin/crm/lead-timeline";

/*
 * One lead in the lead sheet's right panel (API GET /admin/crm/leads/:id/timeline): who the customer is, the status,
 * the agent the lead is assigned to, which agent contacted them last and when, the last discussion, the next
 * follow-up, then the full vertical timeline (same as the Edit lead pop-up). Entries without an agent (automatic
 * ones) show the assigned agent instead of "System".
 */

const when = (at) => (at ? `${dayLabel(at.slice(0, 10))}${timeLabel(at) ? `, ${timeLabel(at)}` : ""}` : "");

function Row({ icon: Icon, label, children }) {
  if (!children) return null;
  return (
    <div className="flex gap-2 text-xs">
      <Icon className="mt-0.5 size-3.5 shrink-0 text-ink-muted" aria-hidden />
      <span className="w-24 shrink-0 text-ink-muted">{label}</span>
      <span className="min-w-0 flex-1 font-medium break-words text-ink">{children}</span>
    </div>
  );
}

export function CrmLeadPanel({ leadId, onBack, onOpenProfile }) {
  const [state, setState] = useState({ loading: true, data: null, error: "" });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    const res = await crmLeadTimelineAction(leadId);
    setState(res?.ok ? { loading: false, data: res.data, error: "" } : { loading: false, data: null, error: res?.message || "Could not load the lead." });
  }, [leadId]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    return () => clearTimeout(first);
  }, [load]);

  const d = state.data;
  const lead = d?.lead;
  const last = d?.lastContact;
  const entries = (d?.timeline ?? []).map((e) => (e.agent || e.type === "created" ? e : { ...e, assignedAgent: lead?.assignedAgent }));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-brand-700 hover:bg-surface">
          <ArrowLeft className="size-3.5" aria-hidden />
          Team activity
        </button>
        {lead && (
          <button type="button" onClick={() => onOpenProfile(lead.id)} className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-ink-muted hover:bg-surface hover:text-ink">
            Profile
            <ExternalLink className="size-3" aria-hidden />
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {state.error && <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-ink">{state.error}</p>}
        {!d && state.loading && <p className="py-6 text-center text-sm text-ink-muted">Loading lead…</p>}

        {lead && (
          <>
            <section className="space-y-2 rounded-xl border border-line bg-surface p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{lead.name}</p>
                  <p className="text-xs text-ink-muted tabular">
                    {lead.code}
                    {lead.mobile && ` · ${lead.mobile}`}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <StatusBadge status={lead.status} />
                  {lead.priority && <Badge tone={lead.priority === "Hot" ? "danger" : lead.priority === "Cold" ? "info" : "warning"}>{lead.priority}</Badge>}
                </div>
              </div>

              <div className="space-y-1.5 border-t border-line pt-2">
                <Row icon={UserRound} label="Assigned agent">{lead.assignedAgent || "Not assigned"}</Row>
                <Row icon={PhoneCall} label="Last contacted">
                  {last ? (
                    <>
                      {last.agent} · {when(last.at)}
                      {last.reason && <span className="block font-normal text-ink-soft">{last.reason}</span>}
                    </>
                  ) : (
                    "No agent has contacted yet"
                  )}
                </Row>
                <Row icon={MessageSquareText} label="Last discussion">{last?.note || lead.lastDiscussion}</Row>
                <Row icon={Clock3} label="Calls">{lead.callAttempts > 0 ? `${lead.callAttempts} attempt${lead.callAttempts === 1 ? "" : "s"}${lead.lastCallDate ? `, last ${dayLabel(lead.lastCallDate)}` : ""}` : ""}</Row>
                <Row icon={UsersRound} label="Talked with">{d.agents?.length ? d.agents.join(", ") : ""}</Row>
                <Row icon={Sprout} label="Crop">{lead.crop}</Row>
                <Row icon={MapPin} label="Location">{lead.location}</Row>
                <Row icon={Phone} label="Source">{lead.source}</Row>
              </div>
              {lead.nextFollowUp && <FollowUp date={lead.nextFollowUp} />}
            </section>

            <LeadTimeline key={entries[0]?.id ?? "empty"} entries={entries} className="max-h-none border-line bg-surface" />
          </>
        )}
      </div>
    </div>
  );
}
