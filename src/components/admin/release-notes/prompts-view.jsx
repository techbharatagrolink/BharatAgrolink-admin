"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Copy, Download, FileCode2, MessageSquareCode, Search, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { Chips, updatesHref } from "./docs-list";
import { PLATFORM, PlatformBadge, TYPE, TypeBadge, dayLabel } from "./shared";

/*
 * Prompts: every change that goes live on the marketplace website, the mobile app or the seller panel becomes a
 * ready-made prompt here, automatically (one per change: what it did, its commit, the files it changed). When that
 * area needs work again, copy its prompt, type the new task, and hand it to the developer or the AI coding assistant:
 * they start from how it was built. A combined prompt per platform covers the whole date range.
 */

const PROJECT = {
  website: {
    repo: "BharatAgrolink-Marketplace",
    name: "Bharat Agrolink marketplace website (customer-facing)",
    stack: "Next.js 16 (app router), React 19, Tailwind CSS 4",
    check: "Check it on phone, tablet and desktop widths, signed in and signed out, and that SEO tags and page speed are not made worse.",
  },
  app: {
    repo: "BharatAgrolink-App",
    name: "Bharat Agrolink mobile app (customers)",
    stack: "the project's existing mobile stack (read its package files first)",
    check: "Check it on Android and iOS, on a small and a large screen, and on a slow network. Say whether a new app version is needed.",
  },
  seller: {
    repo: "seller-test",
    name: "Bharat Agrolink seller panel (vendors)",
    stack: "Next.js 16 (app router), React 19, Tailwind CSS 4",
    check: "Check it on phone, tablet and desktop widths, with a seller account that has the right permissions and one that does not.",
  },
};

const TASK_PLACEHOLDER = "<Describe the change you need now: what should change, on which page / screen, and for whom.>";
const MAX_FILES = 40;

const project = (platform) => PROJECT[platform] ?? PROJECT.website;
const typeLabel = (t) => (TYPE[t] ?? TYPE.improvement).label;
const range = (from, to) => (from === to ? dayLabel(from) : `${dayLabel(from)} to ${dayLabel(to)}`);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const files = (n) => (Array.isArray(n.files) ? n.files : []);
/** Commit message body without trailers (Co-Authored-By, Signed-off-by) and blank runs. */
const body = (n) =>
  String(n.body ?? "")
    .split(/\r?\n/)
    .filter((l) => !/^(co-authored-by|signed-off-by|generated with)/i.test(l.trim()))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 1500);

function fileBlock(list) {
  if (!list.length) return ["(The file list is not recorded for this change; find the files with `git show --stat`.)"];
  return [...list.slice(0, MAX_FILES).map((f) => `- ${f}`), ...(list.length > MAX_FILES ? [`- … and ${list.length - MAX_FILES} more (see \`git show --stat\`)`] : [])];
}

/** The reusable prompt of one change: how it was built, then the new task, then the working rules. */
export function changePrompt(n, task) {
  const p = project(n.platform);
  const sha = n.sha.slice(0, 7);
  const msg = body(n);
  return [
    `You are working in the ${p.repo} repository: the ${p.name}. Stack: ${p.stack}.`,
    "",
    "## Earlier change to build on",
    `${n.title} (${typeLabel(n.type)}${n.size === "big" ? ", big change" : ""}, live on ${dayLabel(n.date)}${n.appVersion ? `, app ${n.appVersion}` : ""})`,
    ...(n.details ? [`What it is for: ${n.details}`] : []),
    `Commit ${sha}${n.author ? ` by ${n.author}` : ""}: "${n.rawSubject}"`,
    ...(msg ? ["", "Commit message:", msg] : []),
    "",
    "Files it changed:",
    ...fileBlock(files(n)),
    "",
    "## Task",
    task || TASK_PLACEHOLDER,
    "",
    "## How to work",
    `- First run \`git show ${sha}\` and read the files above, so you change the code the way it was built.`,
    "- Reuse the components, helpers and API calls that change added; do not create a second version of them.",
    "- Keep what it already does working, and change only the files the task needs.",
    "- Data and prices come from the API; never hard-code amounts, IDs, secrets or customer details.",
    `- ${p.check}`,
    "- If the task is unclear or would undo this change, ask before writing code.",
    "",
    "## When you finish",
    "- List the files you changed and why, how to check the change, and a short commit message in the same style.",
  ].join("\n");
}

/** One prompt for a platform over the whole range: every change, its commit and files, then the task. */
function platformPrompt(platform, rows, { from, to, task }) {
  const p = PROJECT[platform];
  const changes = rows.flatMap((n, i) => [
    `${i + 1}. [${typeLabel(n.type)}${n.size === "big" ? ", big" : ""}] ${n.title}${n.details ? ` (${n.details})` : ""}`,
    `   Commit ${n.sha.slice(0, 7)}: "${n.rawSubject}"`,
    ...(files(n).length ? [`   Files: ${files(n).slice(0, 12).join(", ")}${files(n).length > 12 ? `, +${files(n).length - 12} more` : ""}`] : []),
  ]);
  return [
    `You are working in the ${p.repo} repository: the ${p.name}. Stack: ${p.stack}.`,
    "",
    `## What changed (${range(from, to)}, ${plural(rows.length, "change")})`,
    ...changes,
    "",
    "## Task",
    task || TASK_PLACEHOLDER,
    "",
    "## How to work",
    "- Read the commits above with `git show <commit>` and open the files they touched before you change anything.",
    "- Reuse the existing components, helpers and API calls for this area; do not build a second version.",
    "- Keep every change listed above working; change only the files the task needs.",
    "- Data and prices come from the API; never hard-code amounts, IDs, secrets or customer details.",
    `- ${p.check}`,
    "- If the task is unclear or would undo one of these changes, ask before writing code.",
    "",
    "## When you finish",
    "- List the files you changed and why, how to check the change, and a short commit message in the same style.",
  ].join("\n");
}

function CopyButton({ text, label = "Copy prompt", variant = "primary" }) {
  const [done, setDone] = useState(false);
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1800);
    } catch {
      toast?.notify({ tone: "error", message: "Could not copy. Open the prompt, select the text and copy it by hand." });
    }
  };
  return (
    <Button size="sm" variant={variant} onClick={copy}>
      {done ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      <span aria-live="polite">{done ? "Copied" : label}</span>
    </Button>
  );
}

function downloadText(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

function PromptBox({ text, short }) {
  return (
    <pre
      className={cn(
        "overflow-auto rounded-lg border border-line bg-surface-muted p-3.5 font-mono text-[12.5px] leading-relaxed break-words whitespace-pre-wrap text-ink",
        short ? "max-h-36 overflow-hidden [mask-image:linear-gradient(to_bottom,black_60%,transparent)]" : "max-h-[28rem]"
      )}
    >
      {text}
    </pre>
  );
}

function ChangeCard({ note, prompt }) {
  const [open, setOpen] = useState(false);
  const count = files(note).length;
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2 px-4 pt-3.5 pb-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            <PlatformBadge platform={note.platform} version={note.platform === "app" ? note.appVersion.split(" ")[0] : ""} />
            <TypeBadge type={note.type} />
            {note.size === "big" ? <span className="rounded-full bg-warning-bg px-2 py-0.5 text-[11px] font-semibold text-warning-ink">Big</span> : null}
          </div>
          <p className="font-medium text-ink">{note.title}</p>
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-small text-ink-muted">
            <span className="font-mono">{note.sha.slice(0, 7)}</span>
            {note.author ? <span>{note.author}</span> : null}
            <span className="inline-flex items-center gap-1">
              <FileCode2 className="size-3.5" aria-hidden />
              {count ? plural(count, "file") : "Files not recorded"}
            </span>
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            {open ? "Less" : "Full prompt"}
            <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
          </Button>
          <CopyButton text={prompt} />
        </div>
      </div>
      <div className="px-4 pb-4">
        <PromptBox text={prompt} short={!open} />
      </div>
    </Card>
  );
}

export function PromptsView({ rows, params, from, to, today, weekAgo, total, truncated }) {
  const [task, setTask] = useState("");
  const [find, setFind] = useState("");
  const t = task.trim();

  const shown = useMemo(() => {
    const words = find.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return rows;
    return rows.filter((n) => {
      const hay = [n.title, n.details, n.rawSubject, n.sha, n.author, ...files(n)].join(" ").toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [rows, find]);

  // newest day first, then the platforms in a fixed order
  const days = useMemo(() => {
    const by = new Map();
    for (const n of shown) by.set(n.date, [...(by.get(n.date) ?? []), n]);
    return [...by.entries()].sort(([a], [b]) => (a < b ? 1 : -1));
  }, [shown]);
  const platforms = useMemo(
    () => ["website", "app", "seller"].map((p) => [p, shown.filter((n) => n.platform === p)]).filter(([, list]) => list.length),
    [shown]
  );
  const prompts = new Map(shown.map((n) => [n.id, changePrompt(n, t)]));
  const everything = [
    `# Prompts: changes live on ${range(from, to)}`,
    ...shown.map((n) => `\n---\n\n## ${PLATFORM[n.platform]?.label ?? n.platform} · ${n.title}\n\n${prompts.get(n.id)}`),
  ].join("\n");
  const fileName = `prompts-${from}${from === to ? "" : `-to-${to}`}.md`;

  return (
    <div className="space-y-4">
      <Notice tone="info">
        Every change that goes live on the website, the app or the seller panel becomes a prompt here on its own: what it did, its commit and the
        files it changed. When that area needs work again, type the new task below, copy the prompt and give it to the developer or the AI coding
        assistant.
      </Notice>

      {/* ---------- range, platform, search ---------- */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <form action="/admin/updates" className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="view" value="prompts" />
          {params.platform ? <input type="hidden" name="platform" value={params.platform} /> : null}
          <label className="text-small text-ink-muted">
            From
            <input type="date" name="from" defaultValue={from} max={today} className="mt-1 block h-9 rounded-lg border border-line-strong bg-surface px-2 text-sm text-ink" />
          </label>
          <label className="text-small text-ink-muted">
            To
            <input type="date" name="to" defaultValue={to} max={today} className="mt-1 block h-9 rounded-lg border border-line-strong bg-surface px-2 text-sm text-ink" />
          </label>
          <Button type="submit" variant="secondary">Show</Button>
          <span className="flex gap-1.5 pb-2 text-small">
            <Link href={updatesHref({ ...params, from: today, to: today })} className="text-brand-700 hover:underline">Today</Link>
            <span className="text-ink-muted">·</span>
            <Link href={updatesHref({ ...params, from: weekAgo, to: today })} className="text-brand-700 hover:underline">Last 7 days</Link>
          </span>
        </form>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <Chips params={params} name="platform" items={[["", "All"], ["website", "Website"], ["app", "Mobile app"], ["seller", "Seller panel"]]} />
          <label className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
            <input
              value={find}
              onChange={(e) => setFind(e.target.value)}
              placeholder="Find a change, file or commit"
              aria-label="Find a change, file or commit"
              className="h-9 w-full rounded-lg border border-line-strong bg-surface pr-3 pl-8 text-sm"
            />
          </label>
        </div>
      </div>

      {/* ---------- the new task, written into every prompt ---------- */}
      <Card className="p-4">
        <label htmlFor="prompt-task" className="mb-1.5 flex flex-wrap items-center gap-2 font-semibold text-ink">
          <Wand2 className="size-4 text-brand-600" aria-hidden /> What do you want to change now?
          <span className="font-normal text-ink-muted">(optional)</span>
        </label>
        <textarea
          id="prompt-task"
          value={task}
          onChange={(e) => setTask(e.target.value)}
          rows={3}
          maxLength={3000}
          placeholder="e.g. On the product page, show the delivery date under the price, and hide it when the pincode is not serviceable."
          className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink"
        />
        <p className="mt-1.5 text-small text-ink-muted">Goes into every prompt below as the task. Left empty, the prompts keep a placeholder to fill in later.</p>
      </Card>

      {truncated ? <Notice tone="warning">Only the newest {rows.length} of {total} changes are shown. Pick a shorter range to see them all.</Notice> : null}

      {shown.length === 0 ? (
        <EmptyState
          title={rows.length ? "No change matches the search" : `No changes on ${range(from, to)}`}
          description={rows.length ? "Try other words, a file name or a commit id." : "Nothing went live on the website, app or seller panel in this range. Pick another date range."}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-small text-ink-muted">
              {plural(shown.length, "prompt")} from the changes live on {range(from, to)}
            </p>
            <div className="flex gap-2">
              <CopyButton text={everything} label="Copy all" variant="secondary" />
              <Button size="sm" variant="secondary" onClick={() => downloadText(fileName, everything)}>
                <Download className="size-4" aria-hidden /> Download .md
              </Button>
            </div>
          </div>

          {/* ---------- one prompt per change, by day ---------- */}
          {days.map(([day, list]) => (
            <section key={day} className="space-y-2.5">
              <h3 className="flex items-center gap-2 pt-1 text-sm font-semibold text-ink">
                {dayLabel(day)}
                <span className="font-normal text-ink-muted">· {plural(list.length, "change")}</span>
              </h3>
              {list.map((n) => (
                <ChangeCard key={n.id} note={n} prompt={prompts.get(n.id)} />
              ))}
            </section>
          ))}

          {/* ---------- one prompt per platform for the whole range ---------- */}
          <details className="group rounded-xl border border-line bg-surface">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-semibold text-ink select-none [&::-webkit-details-marker]:hidden">
              <MessageSquareCode className="size-4 text-ink-muted" aria-hidden />
              Combined prompt per platform
              <span className="text-small font-normal text-ink-muted">all changes of {range(from, to)} in one prompt</span>
              <ChevronDown className="ml-auto size-4 text-ink-muted transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="space-y-4 border-t border-line p-4">
              {platforms.map(([platform, list]) => {
                const text = platformPrompt(platform, list, { from, to, task: t });
                return (
                  <div key={platform} className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <PlatformBadge platform={platform} />
                      <span className="text-small text-ink-muted">
                        {plural(list.length, "change")} · <span className="font-mono">{PROJECT[platform].repo}</span>
                      </span>
                      <span className="ml-auto flex gap-2">
                        <Button size="sm" variant="secondary" onClick={() => downloadText(`prompt-${platform}-${from}.md`, text)} aria-label={`Download the ${PLATFORM[platform].label} prompt`}>
                          <Download className="size-4" aria-hidden />
                        </Button>
                        <CopyButton text={text} />
                      </span>
                    </div>
                    <PromptBox text={text} />
                  </div>
                );
              })}
            </div>
          </details>
        </>
      )}
    </div>
  );
}
