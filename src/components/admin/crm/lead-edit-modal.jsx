"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Flame, NotebookPen, Pencil, PhoneCall, Save, Snowflake, Sparkles, Sprout, Sun, Target, UserRound } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { leadEditFormAction, saveLeadEditAction } from "@/lib/actions/admin/crm-sheet";
import { DateField } from "@/components/ui/date-field";
import { LeadTimeline } from "@/components/admin/crm/lead-timeline";

/*
 * "Edit CRM Lead": the PHP crm_leads.php edit form (same fields, options and save, API lead-edit.js).
 * Left: the form in sections (Customer, Lead status, Calls & follow-up, Crop & interest, Notes), one at a time,
 * picked from the tabs or with Back / Next. Right: the customer's discussion timeline (who talked, when, what).
 * Saving keeps the pop-up open and reloads it, so a new discussion note shows up in the timeline at once.
 */

const OTHER = "__other__";

/** Dropdown options plus the stored value when it is not one of them (e.g. season "Kharif"), so a save never drops it. */
const withCurrent = (options, current) => {
  const list = options.map((o) => (typeof o === "object" ? o : { value: o, label: o }));
  return current && !list.some((o) => o.value === current) ? [...list, { value: current, label: `${current} (saved)` }] : list;
};

const PRIORITY_STYLE = {
  Hot: { icon: Flame, on: "border-danger-ink/40 bg-danger-bg text-danger-ink" },
  Warm: { icon: Sun, on: "border-warning-ink/40 bg-warning-bg text-warning-ink" },
  Cold: { icon: Snowflake, on: "border-info-ink/40 bg-info-bg text-info-ink" },
};
const STATUS_TONE = { New: "info", Called: "neutral", Interested: "brand", "Follow Up": "warning", Converted: "success", "Not Interested": "danger" };

/** The sections, their fields (for the filled count and to jump to a field with an error). */
const SECTIONS = [
  { key: "customer", label: "Customer", icon: UserRound, fields: ["name", "mobile", "whatsappAvailability", "customerType", "location", "landHolding"] },
  { key: "status", label: "Lead status", icon: Target, fields: ["status", "stage", "priority", "agentId", "orderValue"] },
  { key: "calls", label: "Calls & follow-up", icon: PhoneCall, fields: ["lastCallDate", "callAttempts", "actionType", "nextFollowUp", "scheduledCallDate", "scheduledCallTime"] },
  { key: "crop", label: "Crop & interest", icon: Sprout, fields: ["currentCrop", "season", "nextSeasonCrop", "productInterest"] },
  { key: "notes", label: "Notes", icon: NotebookPen, fields: ["lastNote", "agentNotes"] },
];
const filled = (v) => v != null && String(v).trim() !== "" && String(v) !== "0";

export function LeadEditButton({ leadId, label = "Edit lead", variant = "secondary", size = "md", onSaved }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size={size} onClick={() => setOpen(true)}>
        <Pencil className="size-4" aria-hidden />
        {label}
      </Button>
      {open && <LeadEditDialog leadId={leadId} onClose={() => setOpen(false)} onSaved={onSaved} />}
    </>
  );
}

export function PriorityPicker({ value, options, onChange }) {
  return (
    <div role="radiogroup" aria-label="Priority" className="grid grid-cols-3 gap-1.5">
      {options.map((p) => {
        const style = PRIORITY_STYLE[p] ?? PRIORITY_STYLE.Warm;
        const Icon = style.icon;
        const on = value === p;
        return (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(p)}
            className={cn("inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border text-sm font-medium transition", on ? style.on : "border-line-strong bg-surface text-ink-soft hover:bg-surface-muted")}
          >
            <Icon className="size-3.5" aria-hidden />
            {p}
          </button>
        );
      })}
    </div>
  );
}

export function LeadEditDialog({ leadId, onClose, onSaved }) {
  const router = useRouter();
  const { notify } = useToast();
  const [state, setState] = useState({ loading: true, error: "", data: null });
  const [values, setValues] = useState(null);
  const [cropOther, setCropOther] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [section, setSection] = useState("customer");
  const [dirty, setDirty] = useState(false);

  const load = useCallback(
    () =>
      leadEditFormAction(leadId).then((res) => {
        if (!res?.ok) return setState({ loading: false, error: res?.message || "Could not load this lead.", data: null });
        setState({ loading: false, error: "", data: res.data });
        setValues(res.data.lead);
        setCropOther(Boolean(res.data.lead.currentCrop) && !res.data.options.crops.includes(res.data.lead.currentCrop));
        setDirty(false);
      }),
    [leadId],
  );

  useEffect(() => {
    let live = true;
    leadEditFormAction(leadId).then((res) => {
      if (!live) return;
      if (!res?.ok) return setState({ loading: false, error: res?.message || "Could not load this lead.", data: null });
      setState({ loading: false, error: "", data: res.data });
      setValues(res.data.lead);
      setCropOther(Boolean(res.data.lead.currentCrop) && !res.data.options.crops.includes(res.data.lead.currentCrop));
    });
    return () => {
      live = false;
    };
  }, [leadId]);

  const set = (key) => (e) => {
    setDirty(true);
    setValues((v) => ({ ...v, [key]: e?.target ? e.target.value : e }));
  };

  async function save(e) {
    e?.preventDefault();
    setSaving(true);
    setErrors({});
    const res = await saveLeadEditAction(leadId, values);
    setSaving(false);
    if (!res?.ok) {
      const fieldErrors = res?.fieldErrors || {};
      setErrors(fieldErrors);
      const first = SECTIONS.find((s) => s.fields.some((f) => fieldErrors[f]));
      if (first) setSection(first.key);
      notify({ tone: "danger", message: res?.message || "Could not save the lead." });
      return;
    }
    notify({ message: res.message || "Lead saved." });
    onSaved?.();
    router.refresh();
    await load(); // the timeline picks up the new discussion
  }

  const o = state.data?.options;
  const index = SECTIONS.findIndex((s) => s.key === section);
  const sectionErrors = (s) => s.fields.filter((f) => errors[f]).length;

  const footer = values ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <div className="flex gap-1.5">
        <Button variant="ghost" size="sm" disabled={index <= 0} onClick={() => setSection(SECTIONS[index - 1].key)}>
          <ChevronLeft className="size-4" aria-hidden /> Back
        </Button>
        <Button variant="ghost" size="sm" disabled={index >= SECTIONS.length - 1} onClick={() => setSection(SECTIONS[index + 1].key)}>
          Next <ChevronRight className="size-4" aria-hidden />
        </Button>
      </div>
      <div className="flex items-center gap-2">
        {dirty && <span className="text-xs text-warning-ink">Unsaved changes</span>}
        <Button variant="secondary" onClick={onClose}>Close</Button>
        <Button variant="primary" type="submit" form="lead-edit-form" loading={saving}>
          <Save className="size-4" aria-hidden />
          Save lead
        </Button>
      </div>
    </div>
  ) : null;

  const title = values ? (
    <span className="flex flex-wrap items-center gap-2">
      {values.name || "Edit lead"}
      <span className="font-mono text-sm font-medium text-ink-muted">{values.code}</span>
    </span>
  ) : "Edit lead";

  return (
    <Dialog open onClose={onClose} title={title} description={values ? `Edit lead · created ${values.date ? formatDate(values.date) : "—"} · ${values.mobile}` : undefined} size="2xl" footer={footer}>
      {state.loading && (
        <div className="grid gap-4 lg:grid-cols-[1fr_22rem]" aria-busy>
          <div className="h-72 animate-pulse rounded-xl bg-surface-muted" />
          <div className="h-72 animate-pulse rounded-xl bg-surface-muted" />
        </div>
      )}
      {state.error && <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-ink">{state.error}</p>}
      {values && o && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <form id="lead-edit-form" onSubmit={save} className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={STATUS_TONE[values.status] ?? "neutral"} dot>{values.status || "New"}</Badge>
              {values.priority && <Badge tone={values.priority === "Hot" ? "danger" : values.priority === "Cold" ? "info" : "warning"}>{values.priority}</Badge>}
              {Number(values.callAttempts) > 0 && <Badge tone="neutral">{values.callAttempts} call{Number(values.callAttempts) === 1 ? "" : "s"}</Badge>}
              {values.nextFollowUp && <Badge tone="info">Follow-up {formatDate(values.nextFollowUp)}</Badge>}
            </div>

            {/* section tabs (same look as the lead sheet's status tabs): one section on screen at a time */}
            <nav role="tablist" aria-label="Lead sections" className="flex flex-wrap gap-1 border-b border-line px-1 py-1">
              {SECTIONS.map((s) => {
                const Icon = s.icon;
                const on = s.key === section;
                const errs = sectionErrors(s);
                const count = s.fields.filter((f) => filled(values[f])).length;
                return (
                  <button
                    key={s.key}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => setSection(s.key)}
                    className={cn(
                      "-mb-[5px] inline-flex h-10 items-center gap-2 rounded-lg border-b-[3px] px-3 text-sm font-semibold transition-colors",
                      on ? "border-brand-600 bg-brand-50 text-brand-700" : "border-transparent text-ink-soft hover:bg-surface-muted hover:text-ink",
                    )}
                  >
                    <Icon className="size-4 shrink-0 text-brand-600" strokeWidth={2.25} aria-hidden />
                    {s.label}
                    <span
                      className={cn(
                        "min-w-5 rounded-full px-1.5 py-px text-center text-xs font-bold tabular",
                        errs ? "bg-danger-ink text-white" : on ? "bg-brand-600 text-white" : "bg-neutral-bg text-ink-soft",
                      )}
                      title={errs ? `${errs} field${errs === 1 ? "" : "s"} to fix` : `${count} of ${s.fields.length} filled`}
                    >
                      {errs ? `${errs} !` : `${count}/${s.fields.length}`}
                    </span>
                  </button>
                );
              })}
            </nav>

            <section className="rounded-xl border border-line bg-surface p-4">
              {section === "customer" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Customer name" required error={errors.name} className="sm:col-span-2">
                    <Input value={values.name} onChange={set("name")} required maxLength={160} placeholder="Farmer / customer name" />
                  </Field>
                  <Field label="WhatsApp number" required error={errors.mobile}>
                    <Input value={values.mobile} onChange={set("mobile")} inputMode="numeric" maxLength={10} required placeholder="10-digit mobile" className="font-mono" />
                  </Field>
                  <Field label="On WhatsApp?">
                    <Select value={values.whatsappAvailability} onChange={set("whatsappAvailability")} options={o.whatsapp} />
                  </Field>
                  <Field label="Farmer / Dealer">
                    <Select value={values.customerType || "Farmer"} onChange={set("customerType")} options={o.customerTypes ?? ["Farmer", "Dealer", "Retailer", "Distributor", "Others"]} />
                  </Field>
                  <Field
                    label="Land holding"
                    error={errors.landHolding}
                    hint={state.data?.landHoldingSaved === false ? "Not saved yet: the database update for land holding has not been run." : "How much land the customer farms."}
                  >
                    <div className="flex gap-2">
                      <Input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={100000}
                        step="any"
                        value={values.landHolding ?? ""}
                        onChange={set("landHolding")}
                        placeholder="e.g. 5"
                        className="min-w-0 flex-1"
                        disabled={state.data?.landHoldingSaved === false}
                      />
                      <Select
                        aria-label="Land unit"
                        value={values.landUnit || "Acre"}
                        onChange={set("landUnit")}
                        options={o.landUnits ?? ["Acre", "Hectare", "Bigha"]}
                        className="w-28 shrink-0"
                        disabled={state.data?.landHoldingSaved === false}
                      />
                    </div>
                  </Field>
                  <Field label="Location" className="sm:col-span-2">
                    <Input value={values.location} onChange={set("location")} maxLength={255} placeholder="Village / district / city" />
                  </Field>
                </div>
              )}

              {section === "status" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Status">
                    <Select value={values.status} onChange={set("status")} options={o.statuses} />
                  </Field>
                  <Field label="Stage">
                    <Select value={values.stage} onChange={set("stage")} options={withCurrent(o.stages, values.stage)} />
                  </Field>
                  <Field label="Priority" className="sm:col-span-2">
                    <PriorityPicker value={values.priority} options={o.priorities} onChange={set("priority")} />
                  </Field>
                  {!state.data.agentLocked && (
                    <Field label="Agent" error={errors.agentId}>
                      <Select value={values.agentId} onChange={set("agentId")} placeholder="Unassigned" options={o.agents} />
                    </Field>
                  )}
                  <Field label="Order value (₹)" error={errors.orderValue} className={state.data.agentLocked ? "sm:col-span-2" : undefined}>
                    <Input type="number" min={0} step="0.01" value={values.orderValue} onChange={set("orderValue")} placeholder="0" />
                  </Field>
                </div>
              )}

              {section === "calls" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Last call date">
                    <DateField value={values.lastCallDate} onChange={set("lastCallDate")} />
                  </Field>
                  <Field label="Call attempts" error={errors.callAttempts}>
                    <Input type="number" min={0} value={values.callAttempts} onChange={set("callAttempts")} />
                  </Field>
                  <Field label="Next action">
                    <Select value={values.actionType} onChange={set("actionType")} placeholder="Select action" options={withCurrent(o.actions, values.actionType)} />
                  </Field>
                  <Field label="Next follow-up date">
                    <DateField value={values.nextFollowUp} onChange={set("nextFollowUp")} />
                  </Field>
                  <Field label="Scheduled call date">
                    <DateField value={values.scheduledCallDate} onChange={set("scheduledCallDate")} />
                  </Field>
                  <Field label="Scheduled call time">
                    <Select value={values.scheduledCallTime} onChange={set("scheduledCallTime")} placeholder="Select time" options={withCurrent(o.times, values.scheduledCallTime)} />
                  </Field>
                </div>
              )}

              {section === "crop" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Current crop" error={errors.currentCrop}>
                    <Select
                      value={cropOther ? OTHER : values.currentCrop}
                      onChange={(e) => {
                        const v = e.target.value;
                        setDirty(true);
                        setCropOther(v === OTHER);
                        setValues((x) => ({ ...x, currentCrop: v === OTHER ? "" : v }));
                      }}
                      placeholder="Select crop"
                      options={[...o.crops, { value: OTHER, label: "Other (type below)" }]}
                    />
                    {cropOther && <Input className="mt-2" value={values.currentCrop} onChange={set("currentCrop")} placeholder="Type the crop name" maxLength={150} />}
                  </Field>
                  <Field label="Season">
                    <Select value={values.season} onChange={set("season")} placeholder="Select season" options={withCurrent(o.seasons, values.season)} />
                  </Field>
                  {state.data.cropSuggestions.length > 0 && (
                    <div className="rounded-lg bg-surface-muted/70 px-3 py-2 text-xs sm:col-span-2">
                      <p className="flex items-center gap-1.5 font-medium text-ink">
                        <Sparkles className="size-3.5 text-brand-600" aria-hidden />
                        Crop guessed from the website: confirm with the customer, then tap to fill
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {state.data.cropSuggestions.map((c) => (
                          <button
                            key={c.crop}
                            type="button"
                            title={`${c.why}${c.date ? ` (${c.date})` : ""}`}
                            onClick={() => {
                              const listed = o.crops.find((x) => x.toLowerCase() === c.crop.toLowerCase());
                              setDirty(true);
                              setCropOther(!listed);
                              setValues((x) => ({ ...x, currentCrop: listed || c.crop }));
                            }}
                            className="rounded-full border border-line-strong bg-surface px-2.5 py-0.5 text-ink hover:border-brand-600 hover:text-brand-700"
                          >
                            {c.crop} <span className="text-ink-muted">· {c.when === "now" ? "latest visit" : "earlier"}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <Field label="Next season crop">
                    <Input value={values.nextSeasonCrop} onChange={set("nextSeasonCrop")} maxLength={150} />
                  </Field>
                  <Field label="Product interest">
                    <Input value={values.productInterest} onChange={set("productInterest")} maxLength={255} placeholder="Products asked about" />
                  </Field>
                </div>
              )}

              {section === "notes" && (
                <div className="grid gap-3">
                  <Field label="Last discussion note" hint="What was discussed today. Saving a new note adds it to the timeline on the right.">
                    <Textarea rows={5} value={values.lastNote} onChange={set("lastNote")} placeholder="e.g. Asked for price of 5 L pack, will order after harvest" />
                  </Field>
                  <Field label="Agent notes / comments" hint="Anything the next caller should know">
                    <Textarea rows={3} value={values.agentNotes} onChange={set("agentNotes")} />
                  </Field>
                </div>
              )}
            </section>

            {section !== "notes" && (
              <button type="button" onClick={() => setSection("notes")} className="flex w-full items-center gap-2 rounded-lg border border-dashed border-line-strong px-3 py-2 text-left text-sm text-ink-soft hover:border-brand-600 hover:text-brand-700">
                <NotebookPen className="size-4 shrink-0" aria-hidden />
                <span className="min-w-0 truncate">{values.lastNote ? `Last discussion: ${values.lastNote}` : "Add today's discussion note"}</span>
              </button>
            )}
          </form>

          <LeadTimeline key={state.data.timeline?.[0]?.id ?? "empty"} entries={state.data.timeline ?? []} className="max-h-[70vh] lg:sticky lg:top-0" />
        </div>
      )}
    </Dialog>
  );
}
