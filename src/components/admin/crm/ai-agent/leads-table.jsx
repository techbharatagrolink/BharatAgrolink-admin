"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, History, PhoneCall, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { AI_AGENT_PATH, CONSENT_SOURCES, blockReason, callStatusLabel, callStatusTone, interestTone } from "@/lib/content/admin/ai-agent";
import { aiBulkConsentAction, aiConsentAction, aiDncAddAction, aiStartCallAction } from "@/lib/actions/admin/ai-agent";
import { when } from "./format";

const th = "px-3 py-2 text-left text-xs font-medium whitespace-nowrap text-ink-muted";
const td = "px-3 py-2.5 align-top";

/** Why "Call with AI" is not available for this row (null = it is). */
function callBlocker(lead, requireConsent) {
  if (!lead.callable_number) return "No valid mobile number";
  if (lead.ai?.dnc) return "On the do-not-call list";
  if (lead.ai?.consent === "revoked") return "Customer withdrew consent";
  if (requireConsent && lead.ai?.consent !== "granted") return "Record consent first";
  if (["queued", "dialing", "ringing", "in_progress"].includes(lead.ai?.last_call_status)) return "A call is running";
  return null;
}

function ConsentBadge({ consent }) {
  if (consent === "granted") return <Badge tone="success" dot>Consent</Badge>;
  if (consent === "revoked") return <Badge tone="danger" dot>Consent withdrawn</Badge>;
  return <Badge tone="neutral">No consent</Badge>;
}

export function AiLeadsTable({ leads, canEdit, requireConsent }) {
  const router = useRouter();
  const { notify } = useToast();
  const [selected, setSelected] = useState(() => new Set());
  const [dialog, setDialog] = useState(null); // { kind: "call" | "consent" | "dnc" | "bulk", lead? }

  const selectable = leads.filter((l) => l.callable_number);
  const allOn = selectable.length > 0 && selectable.every((l) => selected.has(l.crm_lead_id));
  const toggle = (id) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const done = (message) => {
    setDialog(null);
    if (message) notify(message);
    router.refresh();
  };

  if (!leads.length) return <EmptyState title="No CRM leads match" description="Change the filters above." />;

  return (
    <>
      {canEdit && selected.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-brand-50 px-4 py-2 text-sm">
          <span className="font-medium text-brand-700">{selected.size} selected</span>
          <span className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
            <Button size="sm" variant="primary" onClick={() => setDialog({ kind: "bulk" })}>
              <ShieldCheck className="size-4" aria-hidden /> Record consent
            </Button>
          </span>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[56rem] text-sm">
          <thead className="border-b border-line bg-surface-muted">
            <tr>
              {canEdit && (
                <th className={th}>
                  <input
                    type="checkbox"
                    className="size-4 accent-brand-600"
                    aria-label="Select all leads on this page"
                    checked={allOn}
                    onChange={() => setSelected(allOn ? new Set() : new Set(selectable.map((l) => l.crm_lead_id)))}
                  />
                </th>
              )}
              <th className={th}>Lead</th>
              <th className={th}>Crop / location</th>
              <th className={th}>CRM</th>
              <th className={th}>AI calling</th>
              <th className={`${th} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {leads.map((lead) => {
              const ai = lead.ai ?? {};
              const blocker = callBlocker(lead, requireConsent);
              return (
                <tr key={lead.crm_lead_id} className="hover:bg-surface-muted/60">
                  {canEdit && (
                    <td className={td}>
                      <input
                        type="checkbox"
                        className="size-4 accent-brand-600"
                        aria-label={`Select ${lead.lead_name || lead.lead_code}`}
                        disabled={!lead.callable_number}
                        checked={selected.has(lead.crm_lead_id)}
                        onChange={() => toggle(lead.crm_lead_id)}
                      />
                    </td>
                  )}
                  <td className={td}>
                    <Link href={`/admin/crm/leads/${lead.crm_lead_id}`} className="font-medium text-brand-700 hover:underline">
                      {lead.lead_name || "—"}
                    </Link>
                    <span className="block text-xs text-ink-muted tabular">
                      {lead.lead_code} · {lead.mobile ?? "no mobile"}
                    </span>
                  </td>
                  <td className={td}>
                    <span className="block max-w-48 truncate">{lead.current_crop || lead.product_interest || "—"}</span>
                    <span className="block max-w-48 truncate text-xs text-ink-muted">{lead.location || ""}</span>
                  </td>
                  <td className={td}>
                    <span className="block whitespace-nowrap">{lead.crm_status}</span>
                    <Badge tone={lead.priority === "Hot" ? "danger" : lead.priority === "Cold" ? "info" : "warning"}>{lead.priority}</Badge>
                  </td>
                  <td className={td}>
                    <span className="flex flex-wrap gap-1">
                      <ConsentBadge consent={ai.consent} />
                      {ai.dnc && <Badge tone="danger">Do not call</Badge>}
                      {ai.interest && <Badge tone={interestTone(ai.interest)}>Interest: {ai.interest}</Badge>}
                    </span>
                    {ai.last_call_status ? (
                      <span className="mt-1 block text-xs text-ink-muted">
                        Last: <Badge tone={callStatusTone(ai.last_call_status)}>{callStatusLabel(ai.last_call_status)}</Badge> {when(ai.last_call_at)} · {ai.ai_calls} call
                        {ai.ai_calls === 1 ? "" : "s"}
                      </span>
                    ) : (
                      <span className="mt-1 block text-xs text-ink-muted">Not called by AI yet</span>
                    )}
                  </td>
                  <td className={`${td} text-right`}>
                    <span className="inline-flex flex-wrap justify-end gap-1.5">
                      {canEdit && (
                        <Button size="xs" variant="primary" disabled={Boolean(blocker)} title={blocker ?? "Call this lead now with the AI agent"} onClick={() => setDialog({ kind: "call", lead })}>
                          <PhoneCall className="size-3.5" aria-hidden /> Call with AI
                        </Button>
                      )}
                      {canEdit && lead.callable_number && (
                        <Button size="xs" variant="secondary" onClick={() => setDialog({ kind: "consent", lead })}>
                          <ShieldCheck className="size-3.5" aria-hidden /> Consent
                        </Button>
                      )}
                      {canEdit && lead.callable_number && !ai.dnc && (
                        <Button size="xs" variant="danger-outline" onClick={() => setDialog({ kind: "dnc", lead })} title="Never call this number with AI">
                          <Ban className="size-3.5" aria-hidden /> Do not call
                        </Button>
                      )}
                      <Link href={`${AI_AGENT_PATH}?tab=calls&lead=${lead.crm_lead_id}`} className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-small font-medium text-ink-soft hover:bg-neutral-bg hover:text-ink">
                        <History className="size-3.5" aria-hidden /> History
                      </Link>
                    </span>
                    {canEdit && blocker && <span className="mt-1 block text-xs text-ink-muted">{blocker}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {dialog?.kind === "call" && <CallDialog lead={dialog.lead} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === "consent" && <ConsentDialog lead={dialog.lead} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === "bulk" && (
        <ConsentDialog
          ids={[...selected]}
          onClose={() => setDialog(null)}
          onDone={(message) => {
            setSelected(new Set());
            done(message);
          }}
        />
      )}
      {dialog?.kind === "dnc" && <DncDialog lead={dialog.lead} onClose={() => setDialog(null)} onDone={done} />}
    </>
  );
}

function CallDialog({ lead, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(null);
  const [error, setError] = useState(null);

  const call = async () => {
    setBusy(true);
    setError(null);
    const result = await aiStartCallAction(lead.crm_lead_id);
    setBusy(false);
    if (!result.ok) return setError(result.message);
    if (result.data?.status === "blocked") return setBlocked(blockReason(result.data.reason));
    if (result.data?.status === "failed") return setError(`The call could not be placed: ${result.data.reason ?? "voice platform error"}.`);
    onDone(`Calling ${lead.lead_name || lead.lead_code}. The result appears under AI Calls when the call ends.`);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title="Call with AI"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {blocked ? "Close" : "Cancel"}
          </Button>
          {!blocked && (
            <Button variant="primary" onClick={call} loading={busy}>
              <PhoneCall className="size-4" aria-hidden /> Call now
            </Button>
          )}
        </>
      }
    >
      <p className="text-sm text-ink-soft">
        The AI agent will call <span className="font-semibold text-ink">{lead.lead_name || lead.lead_code}</span> ({lead.mobile}) now with the live script. It says it is an AI and that the call is recorded.
      </p>
      {blocked && (
        <Notice tone="warning" title="Call not placed" className="mt-3">
          {blocked}
        </Notice>
      )}
      {error && (
        <Notice tone="danger" className="mt-3">
          {error}
        </Notice>
      )}
    </Dialog>
  );
}

/** One lead (consent given or withdrawn) or many selected leads (consent given). */
function ConsentDialog({ lead, ids, onClose, onDone }) {
  const bulk = !lead;
  const [status, setStatus] = useState("granted");
  const [source, setSource] = useState("");
  const [proof, setProof] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    const result = bulk
      ? await aiBulkConsentAction({ crmLeadIds: ids, source, proofRef: proof })
      : await aiConsentAction({ crmLeadId: lead?.crm_lead_id, status, source, proofRef: proof });
    setBusy(false);
    if (!result.ok) return setError(result.message);
    if (bulk) {
      const skipped = result.data?.skipped?.length ?? 0;
      return onDone(`Consent recorded for ${result.data?.recorded ?? 0} lead(s)${skipped ? `, ${skipped} skipped (no valid mobile)` : ""}.`);
    }
    onDone(status === "granted" ? "Consent recorded." : "Consent withdrawn. The number is now on the do-not-call list.");
  };

  return (
    <Dialog
      open
      onClose={onClose}
      size="md"
      title={bulk ? `Record consent for ${ids.length} lead(s)` : `Consent · ${lead.lead_name || lead.lead_code}`}
      description="Record consent only when the customer really agreed to receive calls. It is saved with your name."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant={status === "revoked" ? "danger" : "primary"} onClick={save} loading={busy}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {!bulk && (
          <Field label="Consent" required>
            {({ id }) => <Select id={id}
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                options={[
                  { value: "granted", label: "Customer agreed to calls" },
                  { value: "revoked", label: "Customer withdrew consent (also adds to do-not-call)" },
                ]}
              />}
          </Field>
        )}
        <Field label="How" required>
          {({ id }) => <Select id={id} value={source} onChange={(e) => setSource(e.target.value)} options={CONSENT_SOURCES} placeholder="Choose…" />}
        </Field>
        <Field label="Proof / note" hint="Who, when, where — e.g. call by Ravi on 12 Dec, WhatsApp message link." required={source === "other"}>
          {({ id, describedBy }) => <Textarea id={id} aria-describedby={describedBy} value={proof} onChange={(e) => setProof(e.target.value)} rows={2} maxLength={500} />}
        </Field>
        {error && <Notice tone="danger">{error}</Notice>}
      </div>
    </Dialog>
  );
}

function DncDialog({ lead, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    const result = await aiDncAddAction({ crmLeadId: lead.crm_lead_id, reason });
    setBusy(false);
    if (!result.ok) return setError(result.message);
    onDone("Added to the do-not-call list. The AI agent will never call this number.");
  };

  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title="Add to do-not-call"
      description={`${lead.lead_name || lead.lead_code} (${lead.mobile}) will never be called by the AI agent.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="danger" onClick={save} loading={busy}>
            Add to do-not-call
          </Button>
        </>
      }
    >
      <Field label="Reason" required>
        {({ id }) => <Input id={id} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} placeholder="e.g. Customer asked not to be called" />}
      </Field>
      {error && (
        <Notice tone="danger" className="mt-3">
          {error}
        </Notice>
      )}
    </Dialog>
  );
}
