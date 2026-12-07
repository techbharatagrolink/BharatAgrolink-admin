import Link from "next/link";
import { ArrowLeft, LayoutGrid, List, PanelTopOpen } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { getResource, resourceRoutes } from "@/lib/content/admin/resources";
import { getResourceRecord } from "@/lib/services/admin/resources";
import { formatDate, formatDateTime, formatINR, formatNumber } from "@/lib/format";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PermissionDenied } from "@/components/ui/states";
import { StructuredValue } from "@/components/data-table/record/structured-value";
import { isLinkField, linkLabel } from "@/lib/format-structured";
import { FieldLabel } from "@/lib/field-icons";

/*
 * Deep view (Universal Table, subtask 5): the dedicated page of one record of any generic admin list, for the
 * lists that have no page of their own. /admin/records/<list key>/<record id>, e.g. /admin/records/cms.blogs/42.
 * Read-only; the list (and its detail modal) keeps the actions. The role needs "view" on the list (checked here
 * and again by the API).
 */

export async function generateMetadata({ params }) {
  const { resource } = await params;
  return { title: `${getResource(decodeURIComponent(resource))?.title ?? "Record"} · Details` };
}

const HIDDEN = /^(__|_)|(CloudflareId)$|^(version|password|token|hash)$/i;
const humanize = (k) => String(k).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").replace(/^./, (c) => c.toUpperCase());
const IMAGE_URL = /^https?:\/\/(?:[^\s/]+\.)?imagedelivery\.net\/\S+$|^https?:\/\/\S+\.(?:jpe?g|png|webp|gif|avif|svg)(?:\?\S*)?$/i;
const stripHtml = (v) => String(v).replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

/** A value as people read it, using the list column's type when there is one. */
function Value({ value, type }) {
  if (value == null || value === "" || (Array.isArray(value) && !value.length)) return <span className="text-ink-muted">—</span>;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  // Lists and objects (variants, services…) as readable cards / lines, never raw JSON.
  if (Array.isArray(value) || typeof value === "object") return <StructuredValue value={value} />;
  if (type === "status" || type === "badge") return <Badge tone="neutral">{String(value)}</Badge>;
  if (type === "currency") return formatINR(Number(value) || 0);
  if (type === "number") return formatNumber(Number(value) || 0);
  if (type === "percent") return `${value}%`;
  if (type === "date") return formatDate(value);
  if (type === "datetime") return formatDateTime(value);
  const text = String(value);
  if (IMAGE_URL.test(text))
    return (
      <a href={text} target="_blank" rel="noopener noreferrer" title="Open the full image">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={text} alt="" className="h-32 w-auto max-w-full rounded-lg border border-line bg-surface-muted object-contain" />
      </a>
    );
  if (/<[a-z][\s\S]*>/i.test(text)) return <p className="max-h-72 overflow-y-auto whitespace-pre-line text-ink-soft">{stripHtml(text)}</p>;
  if (/^https?:\/\//i.test(text))
    return (
      <a href={text} target="_blank" rel="noopener noreferrer" className="break-all text-brand-700 hover:underline">
        {text}
      </a>
    );
  return text;
}

function Fields({ items }) {
  return (
    <dl className="grid grid-cols-1 gap-x-8 px-4 py-2 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(({ key, label, value, type, wide, link }) => (
        <div key={key} className={wide ? "min-w-0 border-b border-line/60 py-3 last:border-0 sm:col-span-2 lg:col-span-3" : "min-w-0 border-b border-line/60 py-3"}>
          <dt className="text-[12.5px] font-medium text-ink-soft">
            <FieldLabel label={label} fieldKey={key} type={type} />
          </dt>
          <dd className="mt-1 min-w-0 text-[14.5px] leading-snug break-words text-ink">
            {link ? (
              // A link field (inventoryHref …): an "Open" link, not its raw address.
              /^https?:\/\//i.test(value) ? (
                <a href={value} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-700 hover:underline">
                  Open ↗
                </a>
              ) : (
                <Link href={value} className="font-medium text-brand-700 hover:underline">
                  Open →
                </Link>
              )
            ) : (
              <Value value={value} type={type} />
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default async function RecordPage({ params }) {
  const { resource: rawKey, id: rawId } = await params;
  const key = decodeURIComponent(rawKey);
  const id = decodeURIComponent(rawId);
  const resource = getResource(key);
  const listRoute = Object.entries(resourceRoutes).find(([, k]) => k === key)?.[0] ?? null;
  const title = resource?.title ?? "Record";

  if (!resource) {
    return (
      <>
        <PageHeader title="Record" />
        <Notice tone="warning">This list does not exist.</Notice>
      </>
    );
  }
  const { user, allowed } = await checkPermission(resource.permission, "view");
  if (!allowed)
    return (
      <>
        <PageHeader title={title} />
        <PermissionDenied module={title} />
      </>
    );

  const result = await getResourceRecord(key, id, user);
  const back = listRoute ? (
    <Link href={listRoute} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-sm font-medium whitespace-nowrap text-ink-soft transition hover:border-line-strong hover:text-ink">
      <ArrowLeft className="size-4" aria-hidden />
      Back to {title}
    </Link>
  ) : null;
  if (!result.ok || !result.record) {
    return (
      <>
        <PageHeader title={title} actions={back} />
        <Notice tone="warning">{result.message || "This record was not found."}</Notice>
      </>
    );
  }

  const record = result.record;
  const columns = (resource.columns ?? []).filter((c) => c.type !== "hidden");
  const labels = Object.fromEntries((resource.form?.fields ?? []).map((f) => [f.name, f.label]));
  const lead = columns.find((c) => c.emphasis && c.type !== "image") ?? columns.find((c) => c.type !== "image") ?? columns[0];
  const heading = lead && record[lead.key] != null && record[lead.key] !== "" ? String(record[lead.key]) : `#${id}`;
  const status = columns.find((c) => c.type === "status" && record[c.key]);

  // Summary: the list's own columns. All details: every other field of the record.
  const shownKeys = new Set(columns.map((c) => c.key));
  const summary = columns
    .filter((c) => c !== lead && c !== status && record[c.key] !== undefined)
    .map((c) => ({ key: c.key, label: typeof c.label === "string" ? c.label : humanize(c.key), value: record[c.key], type: c.type }));
  const details = Object.entries(record)
    .filter(([k]) => !shownKeys.has(k) && !HIDDEN.test(k))
    .map(([k, v]) => ({ key: k, label: labels[k] ?? (isLinkField(k, v) ? linkLabel(k) : humanize(k)), value: v, link: isLinkField(k, v), wide: (typeof v === "string" && v.length > 160) || (Array.isArray(v) && v.some((x) => x && typeof x === "object")) }));

  return (
    <>
      <PageHeader
        title={heading}
        description={`${title} · record ${id}`}
        meta={status ? <Badge tone="neutral">{String(record[status.key])}</Badge> : null}
        actions={
          <>
            {back}
            {listRoute ? (
              <Link
                href={`${listRoute}?view=${encodeURIComponent(id)}`}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3 text-sm font-semibold whitespace-nowrap text-white transition hover:bg-brand-700"
                title="Open this record in its list, where its actions are"
              >
                <PanelTopOpen className="size-4" aria-hidden />
                Open in list
              </Link>
            ) : null}
          </>
        }
      />
      <div className="space-y-4">
        {summary.length ? (
          <Card>
            <CardHeader title={<span className="inline-flex items-center gap-2"><LayoutGrid className="size-[18px] text-brand-600" strokeWidth={2.25} aria-hidden />Summary</span>} />
            <Fields items={summary} />
          </Card>
        ) : null}
        {details.length ? (
          <Card>
            <CardHeader title={<span className="inline-flex items-center gap-2"><List className="size-[18px] text-sky-600" strokeWidth={2.25} aria-hidden />All details</span>} />
            <Fields items={details} />
          </Card>
        ) : null}
      </div>
    </>
  );
}
