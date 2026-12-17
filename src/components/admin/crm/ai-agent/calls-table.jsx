"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Select, Textarea } from "@/components/ui/form";
import { DescriptionList, Notice } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { LANGUAGES, QA_CHECKS, REVIEW_SCORES, TOOL_LABELS, blockReason, callStatusLabel, callStatusTone, interestTone } from "@/lib/content/admin/ai-agent";
import { formatINR } from "@/lib/format";
import { aiCallDetailAction, aiReviewAction } from "@/lib/actions/admin/ai-agent";
import { duration, safeRecording, when, yesNo } from "./format";

const th = "px-3 py-2 text-left text-xs font-medium whitespace-nowrap text-ink-muted";
const td = "px-3 py-2.5 align-top";

export function AiCallsTable({ calls, canEdit }) {
  const [open, setOpen] = useState(null);
  if (!calls.length) return <EmptyState title="No AI calls match" description="Change the filters above, or call a lead from the CRM Leads tab." />;
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[56rem] text-sm">
          <thead className="border-b border-line bg-surface-muted">
            <tr>
              <th className={th}>Call</th>
              <th className={th}>Lead</th>
              <th className={th}>Status</th>
              <th className={th}>Talk time</th>
              <th className={th}>Language</th>
              <th className={th}>Interest</th>
              <th className={th}>Summary</th>
              <th className={th}>Checks</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {calls.map((c) => (
              <tr key={c.id} className="cursor-pointer hover:bg-surface-muted/60" onClick={() => setOpen(c.id)}>
                <td className={td}>
                  <button type="button" className="font-medium text-brand-700 hover:underline" onClick={() => setOpen(c.id)}>
                    #{c.id}
                  </button>
                  <span className="block text-xs whitespace-nowrap text-ink-muted">{when(c.created_at)}</span>
                </td>
                <td className={td}>
                  <span className="block font-medium text-ink">{c.lead_name || "—"}</span>
                  <span className="block text-xs text-ink-muted tabular">
                    {c.crm_lead_code} · {c.mobile}
                  </span>
                </td>
                <td className={td}>
                  <Badge tone={callStatusTone(c.status)} dot>
                    {callStatusLabel(c.status)}
                  </Badge>
                  {c.status === "blocked" && <span className="mt-1 block max-w-44 text-xs text-ink-muted">{blockReason(c.block_reason)}</span>}
                </td>
                <td className={`${td} tabular whitespace-nowrap`}>{duration(c.duration_seconds)}</td>
                <td className={td}>{LANGUAGES[c.detected_language || c.language] ?? (c.detected_language || c.language || "—")}</td>
                <td className={td}>
                  {c.interest_level ? <Badge tone={interestTone(c.interest_level)}>{c.interest_level}</Badge> : "—"}
                  {Number(c.wants_human) ? <span className="mt-1 block text-xs font-medium text-warning-ink">Wants a person</span> : null}
                </td>
                <td className={td}>
                  <span className="line-clamp-2 block max-w-sm text-ink-soft" title={c.summary ?? ""}>
                    {c.summary || "—"}
                  </span>
                </td>
                <td className={td}>{c.auto_failed == null ? "—" : Number(c.auto_failed) ? <Badge tone="danger">{c.auto_failed} failed</Badge> : <Badge tone="success">OK</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && <CallDetailDialog id={open} canEdit={canEdit} onClose={() => setOpen(null)} />}
    </>
  );
}

const CHECK_TONE = { pass: "success", fail: "danger", warn: "warning", na: "neutral" };

function CallDetailDialog({ id, canEdit, onClose }) {
  const [state, setState] = useState({ loading: true, result: null });

  useEffect(() => {
    let live = true;
    aiCallDetailAction(id).then((result) => live && setState({ loading: false, result }));
    return () => {
      live = false;
    };
  }, [id]);

  const call = state.result?.ok ? state.result.data : null;
  const result = call?.result ?? null;
  const recording = safeRecording(result?.recording_url);
  const extracted = result?.extracted && typeof result.extracted === "object" ? Object.entries(result.extracted).filter(([, v]) => v !== null && v !== "" && !(Array.isArray(v) && !v.length)) : [];
  const checks = call?.review?.auto_checks && typeof call.review.auto_checks === "object" ? Object.entries(call.review.auto_checks) : [];

  return (
    <Dialog open onClose={onClose} size="xl" title={call ? `AI call #${call.id} · ${call.lead_name || call.crm_lead_code}` : `AI call #${id}`} description={call ? `${call.crm_lead_code} · ${call.mobile}` : undefined}>
      {state.loading && (
        <p className="flex items-center gap-2 py-8 text-sm text-ink-muted">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Loading the call…
        </p>
      )}
      {!state.loading && !call && <Notice tone="danger">{state.result?.message || "Could not load the call."}</Notice>}
      {call && (
        <div className="space-y-5">
          <DescriptionList
            columns={3}
            items={[
              { label: "Status", value: <Badge tone={callStatusTone(call.status)} dot>{callStatusLabel(call.status)}</Badge> },
              call.status === "blocked" && { label: "Why not placed", value: blockReason(call.block_reason) },
              { label: "Requested", value: when(call.created_at) },
              { label: "Answered", value: when(call.answered_at) },
              { label: "Ended", value: when(call.ended_at) },
              { label: "Talk time", value: duration(call.duration_seconds) },
              { label: "Language", value: LANGUAGES[result?.detected_language || call.language] ?? (result?.detected_language || call.language || "—") },
              { label: "Script", value: call.script || "—" },
              { label: "Attempt", value: call.attempt_no ?? "—" },
              { label: "Interest", value: result?.interest_level ? <Badge tone={interestTone(result.interest_level)}>{result.interest_level}</Badge> : "—" },
              { label: "Wants a person", value: yesNo(result?.wants_human) },
              { label: "Opted out", value: yesNo(result?.opted_out) },
              { label: "Order agreed", value: yesNo(result?.order_agreed) },
              { label: "Callback", value: when(result?.callback_at) },
              { label: "Cost", value: call.cost != null ? `${call.cost} ${call.currency ?? ""}`.trim() : "—" },
              call.ended_reason && { label: "End reason", value: call.ended_reason },
              call.last_error && { label: "Error", value: call.last_error },
            ]}
          />

          {result?.summary && (
            <section>
              <h3 className="mb-1 text-sm font-semibold text-ink">Summary</h3>
              <p className="text-sm whitespace-pre-wrap text-ink-soft">{result.summary}</p>
            </section>
          )}

          <section>
            <h3 className="mb-1.5 text-sm font-semibold text-ink">Recording</h3>
            {recording ? <audio controls preload="none" src={recording} className="w-full" /> : <p className="text-sm text-ink-muted">No recording yet.</p>}
          </section>

          <section>
            <h3 className="mb-1.5 text-sm font-semibold text-ink">Conversation</h3>
            {result?.transcript ? (
              <div className="max-h-80 overflow-y-auto rounded-lg border border-line bg-surface-muted px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap text-ink">{result.transcript}</div>
            ) : (
              <p className="text-sm text-ink-muted">No transcript yet.</p>
            )}
          </section>

          {extracted.length > 0 && (
            <section>
              <h3 className="mb-1.5 text-sm font-semibold text-ink">Saved from the call</h3>
              <DescriptionList columns={3} items={extracted.map(([k, v]) => ({ label: k.replace(/_/g, " "), value: typeof v === "object" ? JSON.stringify(v) : String(v) }))} />
            </section>
          )}

          {call.tool_calls?.length > 0 && <ToolLog rows={call.tool_calls} />}

          {checks.length > 0 && (
            <section>
              <h3 className="mb-1.5 text-sm font-semibold text-ink">Automatic checks</h3>
              <ul className="divide-y divide-line rounded-lg border border-line">
                {checks.map(([key, c]) => (
                  <li key={key} className="flex items-start justify-between gap-3 px-3 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="block text-ink">{QA_CHECKS[key] ?? key.replace(/_/g, " ")}</span>
                      {c?.detail && <span className="block text-xs text-ink-muted">{c.detail}</span>}
                    </span>
                    <Badge tone={CHECK_TONE[c?.result] ?? "neutral"}>{c?.result ?? "—"}</Badge>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(canEdit || call.review?.reviewed_at) && <ReviewForm call={call} canEdit={canEdit} />}
        </div>
      )}
    </Dialog>
  );
}

const SCORE_OPTIONS = [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n}${n === 5 ? " (best)" : n === 1 ? " (poor)" : ""}` }));

function ReviewForm({ call, canEdit }) {
  const router = useRouter();
  const { notify } = useToast();
  const r = call.review ?? {};
  const [form, setForm] = useState(() => ({
    ...Object.fromEntries(REVIEW_SCORES.map(({ key }) => [key, r[key] != null ? String(r[key]) : ""])),
    extraction: r.extraction_correct == null ? "" : Number(r.extraction_correct) ? "yes" : "no",
    notes: r.notes ?? "",
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = async () => {
    setBusy(true);
    setError(null);
    const result = await aiReviewAction(call.id, {
      ...Object.fromEntries(REVIEW_SCORES.map(({ key }) => [key, form[key] || undefined])),
      extractionCorrect: form.extraction === "" ? undefined : form.extraction === "yes",
      notes: form.notes,
    });
    setBusy(false);
    if (!result.ok) return setError(result.message);
    notify("Review saved.");
    router.refresh();
  };

  return (
    <section className="rounded-lg border border-line p-3">
      <h3 className="text-sm font-semibold text-ink">Review</h3>
      {r.reviewed_at && (
        <p className="mb-2 text-xs text-ink-muted">
          Last reviewed by {r.reviewer || "—"} on {when(r.reviewed_at)}
        </p>
      )}
      <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {REVIEW_SCORES.map(({ key, label }) => (
          <Field key={key} label={label}>
            {({ id }) => <Select id={id} value={form[key]} onChange={set(key)} options={SCORE_OPTIONS} placeholder="—" disabled={!canEdit} />}
          </Field>
        ))}
        <Field label="Saved fields correct?">
          {({ id }) => <Select id={id}
              value={form.extraction}
              onChange={set("extraction")}
              options={[
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
              ]}
              placeholder="—"
              disabled={!canEdit}
            />}
        </Field>
      </div>
      <Field label="Notes" className="mt-3">
        {({ id }) => <Textarea id={id} value={form.notes} onChange={set("notes")} rows={2} maxLength={1000} disabled={!canEdit} />}
      </Field>
      {error && (
        <Notice tone="danger" className="mt-3">
          {error}
        </Notice>
      )}
      {canEdit && (
        <div className="mt-3 flex justify-end">
          <Button variant="primary" size="sm" onClick={save} loading={busy}>
            Save review
          </Button>
        </div>
      )}
    </section>
  );
}

/** What the agent looked up during the call, and what it was told it could say. */
function toolResult(row) {
  const r = row.response ?? {};
  if (r.error) return <span className="text-danger-ink">{r.error}</span>;
  switch (row.tool_name) {
    case "get_product_info":
      return r.found ? (r.products ?? []).map((p) => `${p.name}${p.pack ? ` (${p.pack})` : ""}: ${formatINR(p.price_rupees)}${p.in_stock ? "" : " · out of stock"}`).join("; ") : "Not found";
    case "check_stock":
      return `${r.quantity} × ${r.name ?? r.product_ref}: ${r.available ? "available" : "not available"}`;
    case "check_pincode":
      return r.known ? `${r.pincode} ${r.district}, ${r.state}${r.delivery_estimate ? ` · ${r.delivery_estimate}` : ""}` : "Unknown pincode";
    case "get_approved_offers":
      return r.offer ? (
        <>
          <Badge tone="warning">Step {r.offer.step}</Badge> {r.offer.say} — {formatINR(r.offer.unit_price_rupees)}/unit (list {formatINR(r.list_price_rupees)}), {r.quantity} = {formatINR(r.offer.total_rupees)}
        </>
      ) : (
        "No offer given (held the price)"
      );
    default:
      return JSON.stringify(r).slice(0, 160);
  }
}

function ToolLog({ rows }) {
  return (
    <section>
      <h3 className="mb-1.5 text-sm font-semibold text-ink">What the agent looked up</h3>
      <ul className="divide-y divide-line rounded-lg border border-line">
        {rows.map((row) => (
          <li key={row.id} className="grid gap-1 px-3 py-2 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]">
            <span className="text-ink-muted">
              <span className="block font-medium text-ink">{TOOL_LABELS[row.tool_name] ?? row.tool_name}</span>
              <span className="text-xs tabular">{when(row.created_at)}</span>
            </span>
            <span className="min-w-0 break-words text-ink-soft">
              {row.request?.customer_objection && <span className="block text-xs text-ink-muted">Customer: “{row.request.customer_objection}”</span>}
              {toolResult(row)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
