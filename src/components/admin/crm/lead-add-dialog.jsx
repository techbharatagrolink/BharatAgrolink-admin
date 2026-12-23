"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Handshake, Info, Loader2, MapPin, Phone, Save, Sprout, Store, Target, Tractor, Truck, TriangleAlert, UserRound, Users } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { SOURCE_LABEL, useCrmLeadLookup } from "@/components/admin/resource/record-form";
import { PriorityPicker } from "./lead-edit-modal";

/*
 * "Add lead" of the CRM lead sheet: the mobile first (a known number fills the rest and an existing lead is flagged),
 * Farmer / Dealer, then the farm and the lead details. Saved through the lead resource (same API, same checks) as the
 * generic form did; the fields and choices come from the resource's form config (resources/crm.js).
 */

const TYPES = [
  { value: "Farmer", icon: Tractor, note: "Grows crops", name: "Farmer name" },
  { value: "Dealer", icon: Handshake, note: "Agri dealer", name: "Dealer name" },
  { value: "Retailer", icon: Store, note: "Shop", name: "Retailer name" },
  { value: "Distributor", icon: Truck, note: "Wholesale", name: "Distributor name" },
  { value: "Others", icon: Users, note: "FPO, institution…", name: "Customer name" },
];
const UNITS = ["Acre", "Hectare", "Bigha"];
const MOBILE = /^[6-9]\d{9}$/;

const optionsOf = (fields, name, fallback) => fields.find((f) => f.name === name)?.options ?? fallback;

function Section({ step, icon: Icon, title, children }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-3 sm:p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
        <span className="flex size-6 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">{step}</span>
        <Icon className="size-4 text-ink-muted" aria-hidden />
        {title}
      </h3>
      {children}
    </section>
  );
}

/** Farmer / Retailer / Distributor as three cards. */
function TypePicker({ value, onChange }) {
  return (
    // all five on one row at every width (compact on phones: smaller icon and text, no note)
    <div role="radiogroup" aria-label="Farmer / Dealer" className="grid grid-cols-5 gap-1 sm:gap-2">
      {TYPES.map((t) => {
        const on = value === t.value;
        return (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(t.value)}
            className={cn(
              "flex min-w-0 flex-col items-center gap-0.5 rounded-lg border px-0.5 py-2 text-center transition sm:gap-1 sm:rounded-xl sm:px-2 sm:py-2.5",
              on ? "border-brand-600 bg-brand-50 text-brand-800 ring-2 ring-brand-600/20" : "border-line-strong bg-surface text-ink-soft hover:bg-surface-muted",
            )}
          >
            <t.icon className={cn("size-4 sm:size-5", on ? "text-brand-700" : "text-ink-muted")} aria-hidden />
            <span title={t.value} className="w-full truncate text-[10px] leading-tight font-semibold tracking-tight min-[400px]:text-xs min-[400px]:tracking-normal sm:text-sm">{t.value}</span>
            <span className="hidden text-micro text-ink-muted sm:block">{t.note}</span>
          </button>
        );
      })}
    </div>
  );
}

/** What the mobile lookup found: checking / new number / fields filled / an existing lead. */
function MobileStatus({ state, onOpenLead }) {
  if (!state) return null;
  if (state.loading)
    return (
      <p className="mt-2 flex items-center gap-1.5 text-small text-ink-muted">
        <Loader2 className="size-3.5 animate-spin" aria-hidden /> Checking this number…
      </p>
    );
  if (state.error) return <p className="mt-2 text-small text-ink-muted">{state.error}</p>;
  const lead = state.existingLead;
  if (lead)
    return (
      <div role="alert" className="mt-2 flex items-start gap-2 rounded-lg border border-warning-ink/30 bg-warning-bg px-3 py-2 text-small text-warning-ink">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        <div className="min-w-0 flex-1">
          This number already has lead <b>{lead.code || `#${lead.id}`}</b>
          {lead.name ? ` (${lead.name})` : ""}
          {lead.agent ? `, agent ${lead.agent}` : ""}. One lead per number.
        </div>
        <Button size="xs" variant="secondary" onClick={() => onOpenLead(lead.id)}>
          Open lead
        </Button>
      </div>
    );
  const names = { name: "name", crop: "crop", city: "place", landHolding: "land holding", landUnit: "land unit" };
  const filled = (state.filled ?? []).filter((f) => f !== "landUnit").map((f) => names[f] ?? f);
  const sources = [...new Set((state.filled ?? []).map((f) => SOURCE_LABEL[state.from?.[f]] ?? state.from?.[f]).filter(Boolean))];
  return filled.length ? (
    <p className="mt-2 flex items-start gap-1.5 text-small text-success-ink">
      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      Known customer: filled {filled.join(", ")} from their {sources.join(" and ")}. Check and change if needed.
    </p>
  ) : (
    <p className="mt-2 flex items-center gap-1.5 text-small text-ink-muted">
      <Info className="size-3.5 shrink-0" aria-hidden /> New number: nothing saved about this customer yet.
    </p>
  );
}

export function LeadAddDialog({ fields = [], onSubmit, onClose, onOpenLead }) {
  const [values, setValues] = useState({
    mobile: "",
    customerType: "Farmer",
    customerTypeOther: "",
    name: "",
    crop: "",
    city: "",
    landHolding: "",
    landUnit: "Acre",
    source: "",
    priority: "Warm",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, startSaving] = useTransition();
  const lookup = useCrmLeadLookup(true, setValues, [
    { name: "landUnit", default: "Acre" },
    { name: "customerType", default: "Farmer" },
  ]);
  const sources = optionsOf(fields, "source", ["Missed Call", "WhatsApp", "Website Engagement", "Bulk Inquiry", "CSV Import"]);
  const priorities = optionsOf(fields, "priority", ["Hot", "Warm", "Cold"]);
  const type = TYPES.find((t) => t.value === values.customerType) ?? TYPES[0];
  const nameLabel = type.name;
  const existing = lookup.state?.existingLead;

  const set = (key) => (e) => {
    const v = e?.target ? e.target.value : e;
    setValues((x) => ({ ...x, [key]: v }));
    if (errors[key]) setErrors(({ [key]: _gone, ...rest }) => rest);
  };
  const setMobile = (e) => {
    const digits = e.target.value.replace(/\D/g, "").slice(-10);
    setValues((x) => ({ ...x, mobile: digits }));
    if (errors.mobile) setErrors(({ mobile: _gone, ...rest }) => rest);
    lookup.check(digits);
  };

  const validate = () => {
    const e = {};
    if (!MOBILE.test(values.mobile)) e.mobile = "Enter a 10-digit mobile number starting 6–9.";
    if (values.customerType === "Others" && !values.customerTypeOther.trim()) e.customerTypeOther = "Say what this customer is (e.g. FPO, institution).";
    if (!values.name.trim()) e.name = `${nameLabel} is required.`;
    if (!values.crop.trim()) e.crop = "Crop is required.";
    if (!values.source) e.source = "Choose where the lead came from.";
    if (values.landHolding !== "") {
      const n = Number(values.landHolding);
      if (!Number.isFinite(n) || n < 0 || n > 100000) e.landHolding = "Land holding must be a number from 0 to 100000.";
    }
    return e;
  };

  const submit = (event) => {
    event.preventDefault();
    const e = validate();
    setErrors(e);
    setFormError("");
    if (Object.keys(e).length) return;
    startSaving(async () => {
      const others = values.customerType === "Others";
      const result = await onSubmit({ ...values, customerTypeOther: others ? values.customerTypeOther.trim() : "", name: values.name.trim(), crop: values.crop.trim(), city: values.city.trim() }, "");
      if (!result?.ok) {
        setErrors(result?.fieldErrors ?? {});
        setFormError(result?.message || "Could not add the lead.");
      }
    });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title="Add lead"
      description="Start with the mobile number: a customer we already know fills in by itself."
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-ink-muted max-sm:hidden">Assigned automatically to an executive by telecom circle.</p>
          <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="lead-add-form" variant="primary" disabled={saving || Boolean(existing)}>
              {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
              {saving ? "Adding…" : "Add lead"}
            </Button>
          </div>
        </div>
      }
    >
      <form id="lead-add-form" onSubmit={submit} noValidate className="space-y-3">
        {formError && (
          <p role="alert" className="rounded-lg border border-danger-ink/30 bg-danger-bg px-3 py-2 text-sm text-danger-ink">
            {formError}
          </p>
        )}

        <Section step={1} icon={UserRound} title="Customer">
          <div className="space-y-3">
            <Field label="Mobile" required error={errors.mobile}>
              <div className="flex">
                <span className="inline-flex items-center gap-1 rounded-l-lg border border-r-0 border-line-strong bg-surface-muted px-3 text-sm text-ink-muted">
                  <Phone className="size-3.5" aria-hidden /> +91
                </span>
                <Input
                  value={values.mobile}
                  onChange={setMobile}
                  inputMode="numeric"
                  autoComplete="off"
                  autoFocus
                  maxLength={14}
                  placeholder="10-digit mobile"
                  className="rounded-l-none font-mono tracking-wide"
                />
              </div>
            </Field>
            <MobileStatus state={lookup.state} onOpenLead={onOpenLead} />
            <Field label="Farmer / Dealer" required>
              <TypePicker value={values.customerType} onChange={set("customerType")} />
            </Field>
            {values.customerType === "Others" && (
              <Field label="What is this customer?" required error={errors.customerTypeOther}>
                <Input value={values.customerTypeOther} onChange={set("customerTypeOther")} maxLength={120} autoFocus placeholder="e.g. FPO, NGO, institution, contractor" />
              </Field>
            )}
            <Field label={nameLabel} required error={errors.name}>
              <Input value={values.name} onChange={set("name")} maxLength={160} placeholder={type.value === "Others" ? "Customer's full name" : `${type.value}'s full name`} />
            </Field>
          </div>
        </Section>

        <Section step={2} icon={Sprout} title="Farm">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Crop" required error={errors.crop}>
              <Input value={values.crop} onChange={set("crop")} maxLength={150} placeholder="e.g. Soybean, Wheat" />
            </Field>
            <Field label="District / city" error={errors.city}>
              <div className="relative">
                <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
                <Input value={values.city} onChange={set("city")} maxLength={255} placeholder="Village / district / city" className="pl-9" />
              </div>
            </Field>
            <Field label="Land holding" error={errors.landHolding} hint="Leave empty if not known." className="sm:col-span-2">
              <div className="flex flex-wrap gap-2">
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100000}
                  step="any"
                  value={values.landHolding}
                  onChange={set("landHolding")}
                  placeholder="e.g. 5"
                  className="w-32"
                />
                <div role="radiogroup" aria-label="Land unit" className="inline-flex rounded-lg border border-line-strong p-0.5">
                  {UNITS.map((u) => (
                    <button
                      key={u}
                      type="button"
                      role="radio"
                      aria-checked={values.landUnit === u}
                      onClick={() => set("landUnit")(u)}
                      className={cn("rounded-md px-3 py-1.5 text-sm font-medium transition", values.landUnit === u ? "bg-brand-600 text-brand-fg" : "text-ink-soft hover:bg-surface-muted")}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>
            </Field>
          </div>
        </Section>

        <Section step={3} icon={Target} title="Lead">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Source" required error={errors.source}>
              <Select value={values.source} onChange={set("source")} placeholder="Where did the lead come from?" options={sources} />
            </Field>
            <Field label="Priority" required>
              <PriorityPicker value={values.priority} options={priorities} onChange={set("priority")} />
            </Field>
          </div>
        </Section>
      </form>
    </Dialog>
  );
}
