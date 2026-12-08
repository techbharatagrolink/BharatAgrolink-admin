"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { saveCorporateInfoAction } from "@/lib/actions/admin/corporate-site";

const SOCIAL = [
  ["linkedin", "LinkedIn"],
  ["x", "X (Twitter)"],
  ["youtube", "YouTube"],
  ["instagram", "Instagram"],
  ["facebook", "Facebook"],
];

const toForm = (info) => ({
  email: info?.email ?? "",
  enquiryEmail: info?.enquiryEmail ?? "",
  phones: (info?.phones ?? []).join("\n"),
  address: info?.address ?? "",
  availability: info?.availability ?? "",
  officeHours: info?.officeHours ?? "",
  mapQuery: info?.mapQuery ?? "",
  social: { ...(info?.social ?? {}) },
});

/** Website Content > Corporate Website > Contact info. */
export function CorporateInfoForm({ info, canEdit = false }) {
  const [values, setValues] = useState(() => toForm(info));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const { notify } = useToast();

  const set = (name) => (event) => setValues((v) => ({ ...v, [name]: event.target.value }));
  const setSocial = (name) => (event) => setValues((v) => ({ ...v, social: { ...v.social, [name]: event.target.value } }));

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    const result = await saveCorporateInfoAction({ ...values, phones: values.phones.split(/[\n,]/).map((p) => p.trim()).filter(Boolean) });
    setBusy(false);
    setErrors(result?.ok ? {} : result?.details?.fields ?? {});
    notify({ message: result?.ok ? result.data?.message || "Saved." : result?.message || "Could not save.", tone: result?.ok ? "success" : "error" });
    if (result?.ok) router.refresh();
  }

  const mapSrc = values.mapQuery || values.address ? `https://www.google.com/maps?q=${encodeURIComponent(values.mapQuery || values.address)}&output=embed` : "";

  return (
    <form onSubmit={submit} className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
      <div className="space-y-4">
        <Card>
          <CardHeader title="Contact details" description="Shown in Office Information on the Contact Us page and in the footer." />
          <CardBody className="grid gap-4 md:grid-cols-2">
            <Field label="Public email" required error={errors.email} hint="Shown on the website.">
              <Input type="email" value={values.email} onChange={set("email")} disabled={!canEdit} maxLength={120} />
            </Field>
            <Field label="Enquiries go to" required error={errors.enquiryEmail} hint="Every Contact Us enquiry is emailed here (not shown on the site).">
              <Input type="email" value={values.enquiryEmail} onChange={set("enquiryEmail")} disabled={!canEdit} maxLength={120} />
            </Field>
            <Field label="Phone numbers" required error={errors.phones} hint="One per line (up to 5). The first is the main number.">
              <Textarea rows={3} value={values.phones} onChange={set("phones")} disabled={!canEdit} />
            </Field>
            <Field label="Office address" required error={errors.address}>
              <Textarea rows={3} value={values.address} onChange={set("address")} disabled={!canEdit} maxLength={300} />
            </Field>
            <Field label="Availability" hint='e.g. "Available 24×7 on bharatagrolink.com"'>
              <Input value={values.availability} onChange={set("availability")} disabled={!canEdit} maxLength={200} />
            </Field>
            <Field label="Office hours" hint='e.g. "Office hours: 10:00 AM – 7:00 PM"'>
              <Input value={values.officeHours} onChange={set("officeHours")} disabled={!canEdit} maxLength={200} />
            </Field>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Social links" description="Footer icons. Leave a box empty to hide that icon." />
          <CardBody className="grid gap-4 md:grid-cols-2">
            {SOCIAL.map(([key, label]) => (
              <Field key={key} label={label} error={errors[`social.${key}`]}>
                <Input value={values.social[key] ?? ""} onChange={setSocial(key)} disabled={!canEdit} placeholder="https://" maxLength={300} />
              </Field>
            ))}
          </CardBody>
        </Card>
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader title="Map" description="Google Maps search shown on the Contact Us page." />
          <CardBody className="space-y-3">
            <Field label="Map location" hint="A place name or address. Empty = the office address.">
              <Input value={values.mapQuery} onChange={set("mapQuery")} disabled={!canEdit} maxLength={200} />
            </Field>
            {mapSrc ? (
              <iframe title="Map preview" src={mapSrc} className="h-64 w-full rounded-lg border border-line" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
            ) : null}
          </CardBody>
        </Card>
        {canEdit ? (
          <div className="flex justify-end">
            <Button type="submit" variant="primary" loading={busy}>
              Save contact info
            </Button>
          </div>
        ) : null}
      </div>
    </form>
  );
}
