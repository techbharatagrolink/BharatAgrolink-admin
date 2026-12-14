"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpenText, Download, EyeOff, Eye, FilePlus2, GitCommitHorizontal, MoreHorizontal, Pencil, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { addFeatureDocItemsAction, bulkReleaseNotesAction, createFeatureDocAction, syncReleaseNotesAction, updateReleaseNoteAction } from "@/lib/actions/admin/release-notes";
import { cn } from "@/lib/utils";
import { Chips, Pager, SearchBox } from "./docs-list";
import { PlatformBadge, TYPE, TypeBadge, commitUrl, dateTimeLabel } from "./shared";

/* Change audit: every change that went live, as a table. Super admins tick changes to build a feature doc. */

function exportHref(params) {
  const p = new URLSearchParams();
  for (const k of ["platform", "type", "size", "status", "q", "from", "to"]) if (params[k]) p.set(k, params[k]);
  return `/admin/updates/export${p.size ? `?${p}` : ""}`;
}

function EditDialog({ note, onClose, onSaved }) {
  const [title, setTitle] = useState(note.title);
  const [details, setDetails] = useState(note.details ?? "");
  const [type, setType] = useState(note.type);
  const [saving, start] = useTransition();
  const toast = useToast();
  const save = () =>
    start(async () => {
      const res = await updateReleaseNoteAction(note.id, { title, details, type });
      if (!res.ok) return toast?.notify({ tone: "error", message: res.message });
      onSaved();
      onClose();
    });
  return (
    <Dialog
      open
      onClose={onClose}
      title="Edit change"
      description={`Commit: ${note.rawSubject}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={saving} onClick={save}>Save</Button>
        </div>
      }
    >
      <div className="space-y-3">
        <Field label="Change (what the team reads)">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={500} />
        </Field>
        <Field label="Type">
          <select value={type} onChange={(e) => setType(e.target.value)} className="h-9 w-full rounded-lg border border-line-strong bg-surface px-2 text-sm">
            {Object.entries(TYPE).map(([value, t]) => (
              <option key={value} value={value}>{t.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Note for the team (optional)" hint="Where to see it, who it helps.">
          <Textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} maxLength={5000} />
        </Field>
      </div>
    </Dialog>
  );
}

function RowMenu({ note, onEdit, onSaved }) {
  const [open, setOpen] = useState(false);
  const [busy, start] = useTransition();
  const toast = useToast();
  const save = (values) =>
    start(async () => {
      setOpen(false);
      const res = await updateReleaseNoteAction(note.id, values);
      if (!res.ok) return toast?.notify({ tone: "error", message: res.message });
      onSaved();
    });
  const item = "flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-sm hover:bg-surface-muted";
  return (
    <div className="relative">
      <Button size="icon-sm" variant="ghost" aria-label="Change actions" loading={busy} onClick={() => setOpen((v) => !v)}>
        <MoreHorizontal className="size-4" aria-hidden />
      </Button>
      {open ? (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute right-0 z-40 mt-1 w-44 rounded-lg border border-line bg-surface p-1 shadow-[var(--shadow-pop)]">
            <button type="button" className={item} onClick={() => (setOpen(false), onEdit(note))}>
              <Pencil className="size-3.5" aria-hidden /> Edit wording
            </button>
            <button type="button" className={item} onClick={() => save({ size: note.size === "big" ? "small" : "big" })}>
              <RefreshCw className="size-3.5" aria-hidden /> Make {note.size === "big" ? "Small" : "Big"}
            </button>
            {note.status === "hidden" ? (
              <button type="button" className={item} onClick={() => save({ status: "published" })}>
                <Eye className="size-3.5" aria-hidden /> Show
              </button>
            ) : (
              <button type="button" className={item} onClick={() => save({ status: "hidden" })}>
                <EyeOff className="size-3.5" aria-hidden /> Hide
              </button>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

function FeatureDocDialog({ ids, featureDocs, onClose, onDone }) {
  const [mode, setMode] = useState("new");
  const [title, setTitle] = useState("");
  const [docId, setDocId] = useState(featureDocs[0]?.id ?? "");
  const [busy, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const go = () =>
    start(async () => {
      const res = mode === "new" ? await createFeatureDocAction(ids, title.trim()) : await addFeatureDocItemsAction(Number(docId), ids);
      if (!res.ok) return toast?.notify({ tone: "error", message: res.message });
      onDone();
      router.push(`/admin/updates/docs/${res.doc.id}`);
    });
  return (
    <Dialog
      open
      onClose={busy ? () => {} : onClose}
      title="Feature documentation"
      description={`${ids.length} change${ids.length === 1 ? "" : "s"} selected. The document is written from their messages (no code is shared) and takes about half a minute.`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="primary" loading={busy} disabled={mode === "existing" && !docId} onClick={go}>
            {mode === "new" ? "Create feature doc" : "Add and update doc"}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        {featureDocs.length ? (
          <div className="inline-flex rounded-lg border border-line p-0.5 text-small font-medium">
            {[["new", "New doc"], ["existing", "Add to an existing doc"]].map(([value, label]) => (
              <button key={value} type="button" onClick={() => setMode(value)} className={cn("rounded-md px-2.5 py-1", mode === value ? "bg-brand-600 text-white" : "text-ink-muted hover:bg-surface-muted")}>
                {label}
              </button>
            ))}
          </div>
        ) : null}
        {mode === "new" ? (
          <Field label="Name of the feature or module" hint="e.g. Bulk Orders, Seller Management. Leave empty to let it be named from the changes.">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} placeholder="Bulk Orders" autoFocus />
          </Field>
        ) : (
          <Field label="Feature doc">
            <select value={docId} onChange={(e) => setDocId(e.target.value)} className="h-9 w-full rounded-lg border border-line-strong bg-surface px-2 text-sm">
              {featureDocs.map((d) => (
                <option key={d.id} value={d.id}>{d.title}</option>
              ))}
            </select>
          </Field>
        )}
      </div>
    </Dialog>
  );
}

export function ChangeAudit({ data, params }) {
  const router = useRouter();
  const toast = useToast();
  const [selected, setSelected] = useState(() => new Set());
  const [editing, setEditing] = useState(null);
  const [docDialog, setDocDialog] = useState(false);
  const [busy, start] = useTransition();
  const editor = data.editor;
  const refresh = () => router.refresh();
  const allOnPage = data.rows.length > 0 && data.rows.every((r) => selected.has(r.id));
  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const togglePage = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const r of data.rows) allOnPage ? next.delete(r.id) : next.add(r.id);
      return next;
    });
  const bulk = (status) =>
    start(async () => {
      const res = await bulkReleaseNotesAction([...selected], status);
      if (!res.ok) return toast?.notify({ tone: "error", message: res.message });
      setSelected(new Set());
      refresh();
    });
  const sync = () =>
    start(async () => {
      const res = await syncReleaseNotesAction();
      if (!res.ok) toast?.notify({ tone: "error", message: res.message || "GitHub sync failed." });
      else toast?.notify(`GitHub read: ${Object.values(res.added ?? {}).reduce((a, b) => a + b, 0)} new change(s).`);
      refresh();
    });
  const ghError = data.github?.repos?.find((r) => r.error);

  return (
    <div className="space-y-3">
      {editor && (!data.github?.connected || ghError) ? (
        <Notice tone="warning">
          {!data.github?.connected
            ? "GitHub is not connected yet (RELEASE_NOTES_GITHUB_TOKEN on the API server): new changes come in only when the import script runs."
            : `Last GitHub error: ${ghError.error}.`}
        </Notice>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Chips params={params} name="platform" items={[["", "All"], ["website", "Website"], ["app", "Mobile app"], ["seller", "Seller panel"]]} />
          <Chips params={params} name="type" items={[["", "All types"], ["feature", "Features"], ["fix", "Fixes"], ["improvement", "Improvements"], ["design", "Design"]]} />
          <Chips params={params} name="size" items={[["", "Any impact"], ["big", "Big"], ["small", "Small"]]} />
          {editor ? <Chips params={params} name="status" items={[["", "Live"], ["hidden", "Hidden"], ["all", "All"]]} /> : null}
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <SearchBox params={params} placeholder="Search change, author, commit" />
          <a href={exportHref(params)} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-button hover:bg-surface-muted">
            <Download className="size-4" aria-hidden /> Export CSV
          </a>
          {editor && data.github?.connected ? (
            <Button variant="secondary" loading={busy} onClick={sync}>
              <RefreshCw className="size-4" aria-hidden /> Check GitHub
            </Button>
          ) : null}
        </div>
      </div>

      {editor && selected.size ? (
        <div className="sticky top-16 z-20 flex flex-wrap items-center gap-2 rounded-lg border border-brand-600/30 bg-brand-50 px-3 py-2 text-sm text-brand-700 shadow-sm">
          <b>{selected.size} selected</b>
          <Button size="sm" variant="primary" onClick={() => setDocDialog(true)}>
            <FilePlus2 className="size-4" aria-hidden /> Create feature doc
          </Button>
          <Button size="sm" variant="secondary" loading={busy} onClick={() => bulk("hidden")}>
            <EyeOff className="size-4" aria-hidden /> Hide
          </Button>
          <Button size="sm" variant="secondary" loading={busy} onClick={() => bulk("published")}>
            <Eye className="size-4" aria-hidden /> Show
          </Button>
          <button type="button" className="ml-auto text-small underline" onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      ) : null}

      {data.rows.length === 0 ? (
        <EmptyState title="No changes match" description="Change the filters or the search." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[960px] text-sm">
            <thead className="border-b border-line bg-surface-muted text-left text-label font-medium text-ink-muted">
              <tr>
                {editor ? (
                  <th className="w-10 px-3 py-2.5">
                    <input type="checkbox" className="size-4 accent-brand-600" checked={allOnPage} onChange={togglePage} aria-label="Select all on this page" />
                  </th>
                ) : null}
                <th className="w-44 px-3 py-2.5">Date &amp; time (IST)</th>
                <th className="w-36 px-3 py-2.5">Platform</th>
                <th className="w-32 px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5">Change</th>
                <th className="w-20 px-3 py-2.5">Impact</th>
                <th className="w-28 px-3 py-2.5">Commit</th>
                <th className="w-32 px-3 py-2.5">Author</th>
                {editor ? <th className="w-12 px-2 py-2.5" aria-label="Actions" /> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.rows.map((n) => (
                <tr key={n.id} className={cn("align-top hover:bg-surface-muted/60", selected.has(n.id) && "bg-brand-50/60", n.status === "hidden" && "opacity-60")}>
                  {editor ? (
                    <td className="px-3 py-2.5">
                      <input type="checkbox" className="size-4 accent-brand-600" checked={selected.has(n.id)} onChange={() => toggle(n.id)} aria-label={`Select ${n.title}`} />
                    </td>
                  ) : null}
                  <td className="px-3 py-2.5 whitespace-nowrap text-ink-muted tabular">{dateTimeLabel(n.releasedAt)}</td>
                  <td className="px-3 py-2.5"><PlatformBadge platform={n.platform} version={n.platform === "app" ? n.appVersion.split(" ")[0] : ""} /></td>
                  <td className="px-3 py-2.5"><TypeBadge type={n.type} /></td>
                  <td className="px-3 py-2.5">
                    <p className="font-medium text-ink">{n.title}</p>
                    {n.details ? <p className="mt-0.5 text-small text-ink-muted">{n.details}</p> : null}
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-small">
                      {n.releaseDocId ? (
                        <Link href={`/admin/updates/docs/${n.releaseDocId}`} className="inline-flex items-center gap-1 text-brand-700 hover:underline">
                          Release note
                        </Link>
                      ) : null}
                      {n.featureDocs.map((d) => (
                        <Link key={d.id} href={`/admin/updates/docs/${d.id}`} className="inline-flex items-center gap-1 text-brand-700 hover:underline">
                          <BookOpenText className="size-3.5" aria-hidden /> {d.title}
                        </Link>
                      ))}
                      {n.status === "hidden" ? <Badge tone="neutral">Hidden</Badge> : null}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">{n.size === "big" ? <Badge tone="warning">Big</Badge> : <span className="text-small text-ink-muted">Small</span>}</td>
                  <td className="px-3 py-2.5">
                    {editor ? (
                      <a href={commitUrl(n.repo, n.sha)} target="_blank" rel="noreferrer" title={n.rawSubject} className="inline-flex items-center gap-1 font-mono text-small text-ink-muted hover:text-ink hover:underline">
                        <GitCommitHorizontal className="size-3.5" aria-hidden />
                        {n.sha.slice(0, 7)}
                      </a>
                    ) : (
                      <span className="font-mono text-small text-ink-muted">{n.sha.slice(0, 7)}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-small text-ink-muted">{n.author}</td>
                  {editor ? (
                    <td className="px-2 py-1.5">
                      <RowMenu note={n} onEdit={setEditing} onSaved={refresh} />
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager params={params} page={data.page} pageSize={data.pageSize} total={data.total} />

      {editing ? <EditDialog note={editing} onClose={() => setEditing(null)} onSaved={refresh} /> : null}
      {docDialog ? <FeatureDocDialog ids={[...selected]} featureDocs={data.featureDocs ?? []} onClose={() => setDocDialog(false)} onDone={() => setSelected(new Set())} /> : null}
    </div>
  );
}

