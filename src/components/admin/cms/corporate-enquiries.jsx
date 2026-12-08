"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { updateCorporateEnquiryAction } from "@/lib/actions/admin/corporate-site";

const STATUS = {
  new: { label: "New", tone: "warning" },
  in_progress: { label: "In progress", tone: "info" },
  closed: { label: "Done", tone: "success" },
};
const TYPES = [
  ["", "All types"],
  ["general", "General Enquiries"],
  ["partnership", "Business Partnerships"],
  ["vendor", "Vendor Enquiries"],
  ["investor", "Investor Enquiries"],
];
const when = (v) => (v ? new Date(String(v).replace(" ", "T")).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

/** Website Content > Corporate Website > Enquiries. */
export function CorporateEnquiries({ data, filters, canEdit = false }) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(null);
  const [q, setQ] = useState(filters.q || "");
  const items = data.items ?? [];
  const counts = data.counts ?? {};
  const pages = Math.max(1, Math.ceil((data.total || 0) / (data.limit || 25)));

  function go(next) {
    const params = new URLSearchParams();
    const merged = { ...filters, page: 1, ...next };
    for (const [k, v] of Object.entries(merged)) if (v && !(k === "page" && v === 1) && k !== "limit") params.set(k, String(v));
    router.push(`${pathname}${params.size ? `?${params}` : ""}`);
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex flex-wrap gap-2">
          {[["", "All", (counts.new || 0) + (counts.in_progress || 0) + (counts.closed || 0)], ["new", "New", counts.new], ["in_progress", "In progress", counts.in_progress], ["closed", "Done", counts.closed]].map(([value, label, n]) => (
            <Button key={value || "all"} size="sm" variant={filters.status === value ? "primary" : "outline"} onClick={() => go({ status: value })}>
              {label} {n != null ? `(${n})` : ""}
            </Button>
          ))}
        </div>
        <Select className="w-52" value={filters.type} onChange={(e) => go({ type: e.target.value })} options={TYPES.map(([value, label]) => ({ value, label }))} />
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            go({ q });
          }}
        >
          <Input className="w-64" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email, phone or subject" />
          <Button type="submit" size="sm">
            Search
          </Button>
        </form>
      </div>

      {items.length === 0 ? (
        <Card>
          <CardBody className="py-10 text-center text-ink-muted">No enquiries yet{filters.status || filters.type || filters.q ? " for these filters" : ""}.</CardBody>
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-small">
            <thead className="border-b border-line text-ink-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Received</th>
                <th className="px-4 py-2 font-medium">From</th>
                <th className="px-4 py-2 font-medium">Type</th>
                <th className="px-4 py-2 font-medium">Subject</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Email</th>
              </tr>
            </thead>
            <tbody>
              {items.map((e) => (
                <tr key={e.id} className="cursor-pointer border-b border-line last:border-0 hover:bg-surface-muted" onClick={() => setOpen(e)}>
                  <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{when(e.createdAt)}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{e.name}</p>
                    <p className="text-ink-muted">
                      {e.email} · {e.phone}
                    </p>
                  </td>
                  <td className="px-4 py-3">{e.enquiryTypeLabel}</td>
                  <td className="max-w-xs truncate px-4 py-3 text-ink">{e.subject}</td>
                  <td className="px-4 py-3">
                    <Badge tone={STATUS[e.status]?.tone}>{STATUS[e.status]?.label ?? e.status}</Badge>
                  </td>
                  <td className="px-4 py-3">{e.mailSent ? <Badge tone="success">Sent</Badge> : <Badge tone="danger">Not sent</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {pages > 1 ? (
        <div className="mt-4 flex items-center justify-end gap-2 text-small text-ink-muted">
          <Button size="sm" variant="outline" disabled={filters.page <= 1} onClick={() => go({ page: filters.page - 1 })}>
            Previous
          </Button>
          Page {filters.page} of {pages}
          <Button size="sm" variant="outline" disabled={filters.page >= pages} onClick={() => go({ page: filters.page + 1 })}>
            Next
          </Button>
        </div>
      ) : null}

      {open ? <EnquiryDialog enquiry={open} canEdit={canEdit} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function EnquiryDialog({ enquiry, canEdit, onClose }) {
  const [status, setStatus] = useState(enquiry.status);
  const [note, setNote] = useState(enquiry.adminNote || "");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const { notify } = useToast();

  async function save() {
    setBusy(true);
    const result = await updateCorporateEnquiryAction(enquiry.id, { status, note });
    setBusy(false);
    notify({ message: result?.ok ? "Enquiry updated." : result?.message || "Could not update.", tone: result?.ok ? "success" : "error" });
    if (result?.ok) {
      onClose();
      router.refresh();
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={enquiry.subject}
      description={`${enquiry.enquiryTypeLabel} · ${when(enquiry.createdAt)} · #${enquiry.id}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Close
          </Button>
          {canEdit ? (
            <Button variant="primary" onClick={save} loading={busy}>
              Save
            </Button>
          ) : null}
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-2 rounded-lg bg-surface-muted p-3 text-small sm:grid-cols-3">
          <p>
            <span className="block text-ink-muted">Name</span>
            {enquiry.name}
          </p>
          <p>
            <span className="block text-ink-muted">Email</span>
            <a className="text-brand-700 hover:underline" href={`mailto:${enquiry.email}?subject=${encodeURIComponent(`Re: ${enquiry.subject}`)}`}>
              {enquiry.email}
            </a>
          </p>
          <p>
            <span className="block text-ink-muted">Phone</span>
            <a className="text-brand-700 hover:underline" href={`tel:${enquiry.phone.replace(/[^\d+]/g, "")}`}>
              {enquiry.phone}
            </a>
          </p>
        </div>
        <div>
          <p className="mb-1 text-small text-ink-muted">Message</p>
          <p className="whitespace-pre-wrap rounded-lg border border-line p-3 text-body text-ink">{enquiry.message}</p>
        </div>
        {!enquiry.mailSent ? (
          <p className="rounded-lg bg-danger-bg p-2 text-small text-danger-ink">The email to the support inbox was not sent{enquiry.mailError ? `: ${enquiry.mailError}` : "."} The enquiry is still saved here.</p>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
          <Field label="Status">
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              disabled={!canEdit}
              options={Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label }))}
            />
          </Field>
          <Field label="Internal note" hint={enquiry.handledBy ? `Last updated by ${enquiry.handledBy}` : "Only visible in admin."}>
            <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} disabled={!canEdit} maxLength={1000} />
          </Field>
        </div>
      </div>
    </Dialog>
  );
}
