"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Save, Sparkles } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { leadEditFormAction, saveLeadEditAction } from "@/lib/actions/admin/crm-sheet";

/*
 * "Edit CRM Lead": the PHP crm_leads.php edit form (same fields, options and save, API lead-edit.js).
 * The website crop guess is offered under Current Crop; it is saved only when the executive picks it.
 */

const OTHER = "__other__";

/** Dropdown options plus the stored value when it is not one of them (e.g. season "Kharif"), so a save never drops it. */
const withCurrent = (options, current) => {
  const list = options.map((o) => (typeof o === "object" ? o : { value: o, label: o }));
  return current && !list.some((o) => o.value === current) ? [...list, { value: current, label: `${current} (saved)` }] : list;
};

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

export function LeadEditDialog({ leadId, onClose, onSaved }) {
  const router = useRouter();
  const { notify } = useToast();
  const [state, setState] = useState({ loading: true, error: "", data: null });
  const [values, setValues] = useState(null);
  const [cropOther, setCropOther] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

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

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e?.target ? e.target.value : e }));

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    const res = await saveLeadEditAction(leadId, values);
    setSaving(false);
    if (!res?.ok) {
      setErrors(res?.fieldErrors || {});
      notify({ tone: "danger", message: res?.message || "Could not save the lead." });
      return;
    }
    notify({ message: res.message || "Lead saved." });
    onClose();
    onSaved?.();
    router.refresh();
  }

  const o = state.data?.options;
  const footer = values ? (
    <div className="flex justify-end gap-2">
      <Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button variant="primary" type="submit" form="lead-edit-form" loading={saving}>
        <Save className="size-4" aria-hidden />
        Save Lead
      </Button>
    </div>
  ) : null;

  return (
    <Dialog open onClose={onClose} title="Edit CRM Lead" size="xl" footer={footer}>
      {state.loading && <p className="text-sm text-ink-muted">Loading the lead…</p>}
      {state.error && <p className="text-sm text-danger-ink">{state.error}</p>}
      {values && o && (
        <form id="lead-edit-form" onSubmit={save} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Lead ID">
            <Input value={values.code} disabled readOnly />
          </Field>
          <Field label="Date" hint="Lead created on">
            <Input type="date" value={values.date} disabled readOnly />
          </Field>
          <Field label="Customer Name" required error={errors.name} className="sm:col-span-2">
            <Input value={values.name} onChange={set("name")} required maxLength={160} />
          </Field>

          <Field label="WhatsApp No." required error={errors.mobile}>
            <Input value={values.mobile} onChange={set("mobile")} inputMode="numeric" maxLength={10} required />
          </Field>
          <Field label="WhatsApp Availability">
            <Select value={values.whatsappAvailability} onChange={set("whatsappAvailability")} options={o.whatsapp} />
          </Field>
          <Field label="Location">
            <Input value={values.location} onChange={set("location")} maxLength={255} />
          </Field>
          <Field label="Current Crop" error={errors.currentCrop}>
            <Select
              value={cropOther ? OTHER : values.currentCrop}
              onChange={(e) => {
                const v = e.target.value;
                setCropOther(v === OTHER);
                setValues((x) => ({ ...x, currentCrop: v === OTHER ? "" : v }));
              }}
              placeholder="Select Current Crop"
              options={[...o.crops, { value: OTHER, label: "Other (type below)" }]}
            />
            {cropOther && <Input className="mt-2" value={values.currentCrop} onChange={set("currentCrop")} placeholder="Type the crop name" maxLength={150} />}
          </Field>

          {state.data.cropSuggestions.length > 0 && (
            <div className="rounded-lg bg-surface-muted/60 px-3 py-2 text-xs sm:col-span-2 lg:col-span-4">
              <p className="flex items-center gap-1.5 font-medium text-ink">
                <Sparkles className="size-3.5 text-brand-600" aria-hidden />
                Crop guessed from the website (ask the customer, then click to fill Current Crop):
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {state.data.cropSuggestions.map((c) => (
                  <button
                    key={c.crop}
                    type="button"
                    title={`${c.why}${c.date ? ` (${c.date})` : ""}`}
                    onClick={() => {
                      const listed = o.crops.find((x) => x.toLowerCase() === c.crop.toLowerCase());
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

          <Field label="Season">
            <Select value={values.season} onChange={set("season")} placeholder="Select Season" options={withCurrent(o.seasons, values.season)} />
          </Field>
          <Field label="Next Season Crop">
            <Input value={values.nextSeasonCrop} onChange={set("nextSeasonCrop")} maxLength={150} />
          </Field>
          <Field label="Product Interest" className="sm:col-span-2">
            <Input value={values.productInterest} onChange={set("productInterest")} maxLength={255} />
          </Field>

          {!state.data.agentLocked && (
            <Field label="Agent" error={errors.agentId}>
              <Select value={values.agentId} onChange={set("agentId")} placeholder="Unassigned" options={o.agents} />
            </Field>
          )}
          <Field label="Status">
            <Select value={values.status} onChange={set("status")} options={o.statuses} />
          </Field>
          <Field label="Stage">
            <Select value={values.stage} onChange={set("stage")} options={withCurrent(o.stages, values.stage)} />
          </Field>
          <Field label="Priority">
            <Select value={values.priority} onChange={set("priority")} options={o.priorities} />
          </Field>

          <Field label="Call Attempts" error={errors.callAttempts}>
            <Input type="number" min={0} value={values.callAttempts} onChange={set("callAttempts")} />
          </Field>
          <Field label="Last Call Date">
            <Input type="date" value={values.lastCallDate} onChange={set("lastCallDate")} />
          </Field>
          <Field label="Next Follow Up Date">
            <Input type="date" value={values.nextFollowUp} onChange={set("nextFollowUp")} />
          </Field>
          <Field label="Action Type">
            <Select value={values.actionType} onChange={set("actionType")} placeholder="Select Action" options={withCurrent(o.actions, values.actionType)} />
          </Field>

          <Field label="Scheduled Call Date">
            <Input type="date" value={values.scheduledCallDate} onChange={set("scheduledCallDate")} />
          </Field>
          <Field label="Scheduled Call Time">
            <Select value={values.scheduledCallTime} onChange={set("scheduledCallTime")} placeholder="Select Time" options={withCurrent(o.times, values.scheduledCallTime)} />
          </Field>
          <Field label="Order Value" error={errors.orderValue}>
            <Input type="number" min={0} step="0.01" value={values.orderValue} onChange={set("orderValue")} />
          </Field>
          <div className="hidden lg:block" />

          <Field label="Last Discussion Note" className="sm:col-span-2 lg:col-span-4">
            <Textarea rows={3} value={values.lastNote} onChange={set("lastNote")} />
          </Field>
          <Field label="Agent Notes / Comments" className="sm:col-span-2 lg:col-span-4">
            <Textarea rows={3} value={values.agentNotes} onChange={set("agentNotes")} />
          </Field>
        </form>
      )}
    </Dialog>
  );
}
