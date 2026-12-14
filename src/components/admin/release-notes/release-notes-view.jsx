"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, EyeOff, Globe, Pencil, RefreshCw, Smartphone, Sparkles, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { bulkReleaseNotesAction, releaseNotesSeenAction, syncReleaseNotesAction, updateReleaseNoteAction } from "@/lib/actions/admin/release-notes";
import { cn } from "@/lib/utils";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayLabel = (ymd) => {
  const [y, m, d] = String(ymd).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
const PLATFORM = {
  website: { label: "Website", icon: Globe, tone: "info" },
  app: { label: "App", icon: Smartphone, tone: "brand" },
  seller: { label: "Seller panel", icon: Store, tone: "warning" },
};
const STATUS_TONE = { draft: "warning", published: "success", hidden: "neutral" };

function href(params, change) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...change })) if (v) p.set(k, v);
  return `/admin/updates${p.size ? `?${p}` : ""}`;
}

function FilterChips({ params, editor }) {
  const groups = [
    { key: "platform", items: [["", "All"], ["website", "Website"], ["app", "App"], ["seller", "Seller panel"]] },
    { key: "size", items: [["", "Big + Small"], ["big", "Big"], ["small", "Small"]] },
    ...(editor ? [{ key: "status", items: [["", "Published"], ["draft", "Drafts"], ["hidden", "Hidden"], ["all", "All"]] }] : []),
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {groups.map((g) => (
        <div key={g.key} className="inline-flex rounded-lg border border-line bg-surface p-0.5">
          {g.items.map(([value, label]) => {
            const active = (params[g.key] ?? "") === value;
            return (
              <Link key={value || "all"} href={href(params, { [g.key]: value })} scroll={false} className={cn("rounded-md px-2.5 py-1 text-small font-medium", active ? "bg-brand-600 text-white" : "text-ink-muted hover:bg-surface-muted hover:text-ink")}>
                {label}
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function PlatformBadge({ note }) {
  const p = PLATFORM[note.platform] ?? PLATFORM.website;
  const Icon = p.icon;
  return (
    <Badge tone={p.tone}>
      <Icon className="mr-1 inline size-3" aria-hidden />
      {p.label}
      {note.platform === "app" && note.appVersion ? ` ${note.appVersion}` : ""}
    </Badge>
  );
}

/** Super admin controls on one update: edit wording, Big / Small, publish / hide. */
function EditorControls({ note, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(note.title);
  const [details, setDetails] = useState(note.details);
  const [saving, start] = useTransition();
  const toast = useToast();
  const save = (values) =>
    start(async () => {
      const res = await updateReleaseNoteAction(note.id, values);
      if (!res.ok) return toast?.notify({ tone: "error", message: res.message });
      setEditing(false);
      onSaved();
    });
  return (
    <div className="mt-2 space-y-2">
      {editing ? (
        <div className="space-y-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={500} className="h-9 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm" aria-label="Title" />
          <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={2} maxLength={5000} placeholder="More detail for the team (optional): where to see it, who it helps" className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm" aria-label="Details" />
          <div className="flex gap-2">
            <Button size="sm" variant="primary" loading={saving} onClick={() => save({ title, details })}>Save</Button>
            <Button size="sm" variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-1.5 text-small">
        <Badge tone={STATUS_TONE[note.status]}>{note.status === "draft" ? "Draft" : note.status === "hidden" ? "Hidden" : "Published"}</Badge>
        {!editing && (
          <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-ink-muted hover:bg-surface-muted hover:text-ink">
            <Pencil className="size-3" aria-hidden /> Edit
          </button>
        )}
        <button type="button" disabled={saving} onClick={() => save({ size: note.size === "big" ? "small" : "big" })} className="rounded px-1.5 py-0.5 text-ink-muted hover:bg-surface-muted hover:text-ink">
          Make {note.size === "big" ? "Small" : "Big"}
        </button>
        {note.status !== "published" && (
          <button type="button" disabled={saving} onClick={() => save({ status: "published" })} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-success-ink hover:bg-success-bg">
            <Check className="size-3" aria-hidden /> Publish
          </button>
        )}
        {note.status !== "hidden" && (
          <button type="button" disabled={saving} onClick={() => save({ status: "hidden" })} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-ink-muted hover:bg-surface-muted hover:text-ink">
            <EyeOff className="size-3" aria-hidden /> Hide
          </button>
        )}
        <span className="text-micro text-ink-soft" title={note.rawSubject}>
          from: {note.rawSubject.length > 70 ? `${note.rawSubject.slice(0, 70)}…` : note.rawSubject}
        </span>
      </div>
    </div>
  );
}

function BigCard({ note, editor, onSaved }) {
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
          <Sparkles className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <PlatformBadge note={note} />
            <Badge tone="warning">New</Badge>
          </div>
          <p className="font-semibold text-ink">{note.title}</p>
          {note.details ? <p className="mt-1 whitespace-pre-line text-small text-ink-muted">{note.details}</p> : null}
          {editor ? <EditorControls note={note} onSaved={onSaved} /> : null}
        </div>
      </div>
    </Card>
  );
}

function SmallList({ notes, editor, onSaved }) {
  return (
    <Card className="p-4">
      <p className="mb-2 text-small font-semibold text-ink-muted">Small changes ({notes.length})</p>
      <ul className="space-y-2">
        {notes.map((note) => (
          <li key={note.id} className="text-sm">
            <div className="flex items-start gap-2">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ink-soft" aria-hidden />
              <div className="min-w-0 flex-1">
                <span className="mr-2 inline-block align-middle">
                  <PlatformBadge note={note} />
                </span>
                <span className="text-ink">{note.title}</span>
                {note.details ? <p className="text-small text-ink-muted">{note.details}</p> : null}
                {editor ? <EditorControls note={note} onSaved={onSaved} /> : null}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function ReleaseNotesView({ data, params }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, start] = useTransition();
  const refresh = () => router.refresh();

  // opening the page clears the top-bar count
  useEffect(() => {
    releaseNotesSeenAction().then(() => window.dispatchEvent(new Event("ba:updates-seen")));
  }, []);

  const days = useMemo(() => {
    const map = new Map();
    for (const note of data.rows) {
      if (!map.has(note.date)) map.set(note.date, []);
      map.get(note.date).push(note);
    }
    return [...map.entries()];
  }, [data.rows]);

  const publishDay = (notes) =>
    start(async () => {
      const ids = notes.filter((n) => n.status === "draft").map((n) => n.id);
      if (!ids.length) return;
      const res = await bulkReleaseNotesAction(ids, "published");
      if (!res.ok) toast?.notify({ tone: "error", message: res.message });
      refresh();
    });
  const sync = () =>
    start(async () => {
      const res = await syncReleaseNotesAction();
      if (!res.ok) toast?.notify({ tone: "error", message: res.message || "GitHub sync failed." });
      else toast?.notify(`Read GitHub: ${Object.values(res.added ?? {}).reduce((a, b) => a + b, 0)} new change(s).`);
      refresh();
    });

  return (
    <div className="space-y-4">
      {data.editor ? (
        <Notice tone={data.github?.connected ? "info" : "warning"}>
          Updates are written and published automatically; internal work (version bumps, tracking, refactors) is hidden.
          You can fix the wording, switch Big / Small or hide one any time.{" "}
          {data.draftCount ? (
            <>
              <b>{data.draftCount} draft(s)</b> still unpublished.{" "}
              {params.status !== "draft" ? (
                <Link href={href(params, { status: "draft" })} className="font-medium underline">Show drafts</Link>
              ) : null}{" "}
            </>
          ) : null}
          {data.github?.connected
            ? "New website / app / seller panel changes are read from GitHub every 30 minutes."
            : "GitHub is not connected yet (RELEASE_NOTES_GITHUB_TOKEN on the API server), so new changes are added only by the import script."}
          {data.github?.repos?.some((r) => r.error) ? ` Last GitHub error: ${data.github.repos.find((r) => r.error).error}.` : ""}
        </Notice>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <FilterChips params={params} editor={data.editor} />
        {data.editor && data.github?.connected ? (
          <Button size="sm" variant="secondary" loading={busy} onClick={sync}>
            <RefreshCw className="size-4" aria-hidden /> Check GitHub now
          </Button>
        ) : null}
      </div>

      {days.length === 0 ? (
        <EmptyState title="No updates yet" description={data.editor ? "Nothing matches these filters." : "Website and app changes appear here once they are published."} />
      ) : (
        days.map(([day, notes]) => {
          const big = notes.filter((n) => n.size === "big");
          const small = notes.filter((n) => n.size !== "big");
          const drafts = notes.filter((n) => n.status === "draft").length;
          return (
            <section key={day} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-small font-semibold tracking-wide text-ink-muted uppercase">{dayLabel(day)}</h2>
                {data.editor && drafts ? (
                  <Button size="sm" variant="secondary" loading={busy} onClick={() => publishDay(notes)}>
                    <Check className="size-4" aria-hidden /> Publish {drafts} draft(s) of this day
                  </Button>
                ) : null}
              </div>
              {big.map((note) => (
                <BigCard key={note.id} note={note} editor={data.editor} onSaved={refresh} />
              ))}
              {small.length ? <SmallList notes={small} editor={data.editor} onSaved={refresh} /> : null}
            </section>
          );
        })
      )}
      {data.total > data.rows.length ? <p className="text-small text-ink-muted">Showing the latest {data.rows.length} of {data.total}. Use the filters to narrow down.</p> : null}
    </div>
  );
}
