"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, Eye, EyeOff, Pencil, Printer, Sparkles, GitCommitHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/page";
import { useToast } from "@/components/ui/toast";
import { regenerateReleaseDocAction, updateReleaseDocAction } from "@/lib/actions/admin/release-notes";
import { Markdown, PlatformBadge, TypeBadge, commitUrl, dateTimeLabel, dayLabel } from "./shared";

/* One release note or feature doc: the document, the changes it covers, and the super admin's tools. */

function markdownFile(doc) {
  const lines = [
    `# ${doc.title}`,
    "",
    `${doc.kind === "feature" ? "Feature documentation" : "Release note"} · ${dayLabel(doc.date)}${doc.version ? ` · v${doc.version}` : ""} · ${doc.changeCount} change(s)`,
    "",
    doc.summary ? `> ${doc.summary}\n` : "",
    doc.body,
    "",
    "## Changes included",
    ...doc.items.map((i) => `- ${dateTimeLabel(i.releasedAt)} · ${i.platform} · ${i.type} · ${i.title} (${i.sha.slice(0, 7)})`),
    "",
  ];
  return lines.join("\n");
}

function download(doc) {
  const blob = new Blob([markdownFile(doc)], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${doc.title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").slice(0, 80) || "release-note"}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

export function DocView({ doc }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(doc.title);
  const [summary, setSummary] = useState(doc.summary);
  const [body, setBody] = useState(doc.body);
  const [confirm, setConfirm] = useState(false);
  const [busy, start] = useTransition();
  const feature = doc.kind === "feature";
  // OpenAI writes only big changes: feature docs and days with a Big change; small-only days stay a plain list
  const aiDoc = feature || doc.items.some((i) => i.size === "big");

  const save = (values) =>
    start(async () => {
      const res = await updateReleaseDocAction(doc.id, values);
      if (!res.ok) return toast?.notify({ tone: "error", message: res.message });
      setEditing(false);
      router.refresh();
    });
  const rewrite = () =>
    start(async () => {
      setConfirm(false);
      const res = await regenerateReleaseDocAction(doc.id);
      if (!res.ok) return toast?.notify({ tone: "error", message: res.message });
      setTitle(res.doc.title);
      setSummary(res.doc.summary);
      setBody(res.doc.body);
      toast?.notify(res.doc.writer === "ai" ? "Written again." : "Written as a plain list: the AI could not be reached.");
      router.refresh();
    });

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={feature ? "/admin/updates?view=features" : "/admin/updates"} className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden /> Marketplace, App &amp; Seller Updates
        </Link>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden /> Print / PDF
          </Button>
          <Button size="sm" variant="secondary" onClick={() => download(doc)}>
            <Download className="size-4" aria-hidden /> Markdown
          </Button>
          {doc.editor ? (
            <>
              <Button size="sm" variant="secondary" onClick={() => setEditing((v) => !v)}>
                <Pencil className="size-4" aria-hidden /> {editing ? "Close editor" : "Edit"}
              </Button>
              {aiDoc ? (
              <Button size="sm" variant="secondary" loading={busy} onClick={() => (doc.edited ? setConfirm(true) : rewrite())}>
                <Sparkles className="size-4" aria-hidden /> Write again
              </Button>
              ) : null}
              <Button size="sm" variant="ghost" loading={busy} onClick={() => save({ status: doc.status === "hidden" ? "published" : "hidden" })}>
                {doc.status === "hidden" ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
                {doc.status === "hidden" ? "Show" : "Hide"}
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {doc.editor && doc.newSinceEdit ? (
        <Notice tone="warning" className="print:hidden">
          {doc.newSinceEdit} change(s) went live after this note was edited and are not in the text. Use <b>Write again</b> to include them (your edits are replaced).
        </Notice>
      ) : null}
      {doc.editor && doc.writer === "basic" && aiDoc ? (
        <Notice tone="info" className="print:hidden">
          This is a plain list of the changes. {doc.lastError ? `The AI could not write it (${doc.lastError}).` : doc.ai ? "" : "OpenAI is not set up on the API server (OPENAI_API_KEY)."} It is written properly automatically once the AI is reachable.
        </Notice>
      ) : null}

      <Card className="overflow-hidden p-0 print:border-0 print:shadow-none">
        <header className="border-b border-line bg-surface-muted/60 px-6 py-5 sm:px-8">
          <p className="text-label font-semibold tracking-wide text-brand-700 uppercase">{feature ? "Feature documentation" : "Release note"}</p>
          {editing ? (
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} className="mt-2 text-lg font-semibold" aria-label="Title" />
          ) : (
            <h1 className="mt-1 text-[24px] leading-tight font-semibold text-ink">{doc.title}</h1>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-small text-ink-muted">
            <PlatformBadge platform={doc.platform} version={doc.version} />
            <span>{feature ? `Last change ${dayLabel(doc.date)}` : dayLabel(doc.date)}</span>
            <span aria-hidden>·</span>
            <span>{doc.changeCount} change{doc.changeCount === 1 ? "" : "s"}</span>
            {doc.status === "hidden" ? <Badge tone="neutral">Hidden</Badge> : null}
          </div>
        </header>

        <div className="space-y-5 px-6 py-6 sm:px-8">
          {editing ? (
            <div className="space-y-3 print:hidden">
              <Field label="Summary">
                <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} maxLength={3000} />
              </Field>
              <Field label="Document" hint="## for a section heading, - for a point, 1. for a step, **bold**.">
                <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={22} className="font-mono text-[13px]" />
              </Field>
              <div className="flex gap-2">
                <Button variant="primary" loading={busy} onClick={() => save({ title, summary, body })}>Save</Button>
                <Button variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <>
              {doc.summary ? <p className="rounded-lg border-l-4 border-brand-600 bg-brand-50/60 px-4 py-3 text-[15px] leading-relaxed text-ink">{doc.summary}</p> : null}
              <Markdown text={doc.body} />
            </>
          )}
        </div>

        <footer className="border-t border-line px-6 py-3 text-micro text-ink-muted sm:px-8">
          {doc.writer === "ai" ? `Written by AI (${doc.aiModel}) from the commit messages on ${dateTimeLabel(doc.generatedAt)}.` : aiDoc ? `Listed from the changes on ${dateTimeLabel(doc.generatedAt)}.` : `Small changes only, listed as they went live (no AI). ${dateTimeLabel(doc.generatedAt)}.`}
          {doc.edited ? ` Edited${doc.editedBy ? ` by ${doc.editedBy}` : ""} on ${dateTimeLabel(doc.editedAt)}.` : ""}
        </footer>
      </Card>

      <section className="space-y-2">
        <h2 className="text-section font-semibold text-ink">Changes included</h2>
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-line bg-surface-muted text-left text-label font-medium text-ink-muted">
              <tr>
                <th className="w-44 px-3 py-2">Date &amp; time (IST)</th>
                <th className="w-36 px-3 py-2">Platform</th>
                <th className="w-32 px-3 py-2">Type</th>
                <th className="px-3 py-2">Change</th>
                <th className="w-24 px-3 py-2">Commit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {doc.items.map((i) => (
                <tr key={i.id} className="align-top">
                  <td className="px-3 py-2 whitespace-nowrap text-ink-muted tabular">{dateTimeLabel(i.releasedAt)}</td>
                  <td className="px-3 py-2"><PlatformBadge platform={i.platform} /></td>
                  <td className="px-3 py-2"><TypeBadge type={i.type} /></td>
                  <td className="px-3 py-2 text-ink">
                    {i.title} {i.size === "big" ? <Badge tone="warning" className="ml-1">Big</Badge> : null}
                  </td>
                  <td className="px-3 py-2">
                    {doc.editor ? (
                      <a href={commitUrl(i.repo, i.sha)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-small text-ink-muted hover:underline">
                        <GitCommitHorizontal className="size-3.5" aria-hidden />
                        {i.sha.slice(0, 7)}
                      </a>
                    ) : (
                      <span className="font-mono text-small text-ink-muted">{i.sha.slice(0, 7)}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={rewrite}
        title="Write this document again?"
        description="It is written again from its changes. The edits made by hand are replaced."
        confirmLabel="Write again"
      />
    </div>
  );
}
