import Link from "next/link";
import { ArrowRight, BookOpenText, FileText, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { PlatformBadge, dayLabel } from "./shared";
import { SmartSearchField } from "@/components/ui/smart-search-field";

/* Release notes (one per platform per day) and feature docs, as a list of document cards. */

export function updatesHref(params, change = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...change })) if (v != null && v !== "") p.set(k, String(v));
  return `/admin/updates${p.size ? `?${p}` : ""}`;
}

export function Chips({ params, name, items }) {
  return (
    <div className="inline-flex rounded-lg border border-line bg-surface p-0.5" role="group">
      {items.map(([value, label]) => {
        const active = (params[name] ?? "") === value;
        return (
          <Link
            key={value || "all"}
            href={updatesHref(params, { [name]: value, page: "" })}
            scroll={false}
            aria-current={active ? "true" : undefined}
            className={cn("rounded-md px-2.5 py-1 text-small font-medium", active ? "bg-brand-600 text-white" : "text-ink-muted hover:bg-surface-muted hover:text-ink")}
          >
            {label}
          </Link>
        );
      })}
    </div>
  );
}

export function SearchBox({ params, placeholder }) {
  return (
    <form action="/admin/updates" className="relative w-full sm:w-72">
      {Object.entries(params).map(([k, v]) => (v && k !== "q" && k !== "page" ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
      <SmartSearchField name="q" defaultValue={params.q ?? ""} placeholder={placeholder} className="h-9 w-full rounded-lg border border-line-strong bg-surface pr-3 pl-8 text-sm" aria-label="Search" />
    </form>
  );
}

export function Pager({ params, page, pageSize, total }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-2 pt-2 text-small text-ink-muted">
      <span>
        Page {page} of {pages} · {total} total
      </span>
      <div className="flex gap-2">
        {page > 1 ? <Link className="rounded-md border border-line px-3 py-1 hover:bg-surface-muted" href={updatesHref(params, { page: page - 1 })}>Previous</Link> : null}
        {page < pages ? <Link className="rounded-md border border-line px-3 py-1 hover:bg-surface-muted" href={updatesHref(params, { page: page + 1 })}>Next</Link> : null}
      </div>
    </div>
  );
}

function DocCard({ doc }) {
  const feature = doc.kind === "feature";
  return (
    <Card className="group relative overflow-hidden p-0 transition-shadow hover:shadow-md">
      <span className={cn("absolute inset-y-0 left-0 w-1", feature ? "bg-brand-600" : "bg-info-ink/60")} aria-hidden />
      <div className="flex flex-col gap-3 p-4 pl-5 sm:flex-row sm:items-start">
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", feature ? "bg-brand-50 text-brand-700" : "bg-info-bg text-info-ink")}>
          {feature ? <BookOpenText className="size-5" aria-hidden /> : <FileText className="size-5" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-1.5 text-small text-ink-muted">
            <PlatformBadge platform={doc.platform} version={doc.version} />
            <span>{feature ? `Updated ${dayLabel(doc.date)}` : dayLabel(doc.date)}</span>
            <span aria-hidden>·</span>
            <span>{doc.changeCount} change{doc.changeCount === 1 ? "" : "s"}</span>
            {doc.status === "hidden" ? <Badge tone="neutral">Hidden</Badge> : null}
            {doc.edited ? <Badge tone="neutral">Edited</Badge> : null}
          </div>
          <h3 className="text-[16px] font-semibold text-ink">
            <Link href={`/admin/updates/docs/${doc.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
              {doc.title}
            </Link>
          </h3>
          {doc.summary ? <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{doc.summary}</p> : null}
          {doc.highlights?.length ? (
            <ul className="mt-2 space-y-0.5 text-small text-ink-soft">
              {doc.highlights.map((h, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-success-ink" aria-hidden />
                  <span className="line-clamp-1">{h.replace(/\*\*/g, "")}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <span className="hidden shrink-0 items-center gap-1 self-center text-small font-medium text-brand-700 sm:inline-flex">
          {feature ? "Open doc" : "Read release note"} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </div>
    </Card>
  );
}

export function DocsList({ data, params, kind }) {
  const feature = kind === "feature";
  return (
    <div className="space-y-3">
      {feature && data.editor ? (
        <Notice tone="info" title="Document a whole module">
          Building something big, like Bulk Orders or Seller Management? Open <b>Change audit</b>, tick the changes that belong to it (any days, any platform) and click <b>Create feature doc</b>. The overview, who uses it, how it works, rules and timeline are written for you.
        </Notice>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Chips params={params} name="platform" items={[["", "All"], ["website", "Website"], ["app", "Mobile app"], ["seller", "Seller panel"], ...(feature ? [["multi", "Several"]] : [])]} />
          {data.editor ? <Chips params={params} name="status" items={[["", "Published"], ["hidden", "Hidden"]]} /> : null}
        </div>
        <SearchBox params={params} placeholder={feature ? "Search feature docs" : "Search release notes"} />
      </div>
      {data.rows.length === 0 ? (
        <EmptyState
          title={feature ? "No feature docs yet" : "No release notes yet"}
          description={feature ? (data.editor ? "Create one from Change audit." : "Documentation of big modules appears here.") : "Release notes appear here as soon as website, app or seller panel changes go live."}
        />
      ) : (
        data.rows.map((doc) => <DocCard key={doc.id} doc={doc} />)
      )}
      <Pager params={params} page={data.page} pageSize={data.pageSize} total={data.total} />
    </div>
  );
}
