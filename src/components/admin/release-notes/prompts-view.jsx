"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Check, ChevronDown, Code2, Copy, Download, FileCode2, GitBranch, MessageSquareCode, RefreshCw, Search, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { triggerDevAnalysisAction } from "@/lib/actions/admin/release-notes";
import { Chips, updatesHref } from "./docs-list";
import { PLATFORM, PlatformBadge, TYPE, TypeBadge, dayLabel } from "./shared";
import { SmartSearchField } from "@/components/ui/smart-search-field";
import { smartMatch } from "@/lib/smart-search";
import { DevContextPanel } from "./dev-context-panel";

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

/** Full 13-section GitHub-based Claude Code Handoff Prompt with strict Localhost / GitHub / Production separation. */
export function changePrompt(n, task) {
  const p = project(n.platform);
  const sha = n.sha.slice(0, 7);
  const repoUrl = `https://github.com/techbharatagrolink/${p.repo}`;
  const msg = body(n);
  const a = n.analysis;
  const incomplete = !a || a.evidenceType !== "code_diff";
  const fd = a?.filesDetail;
  const perFile = a?.fileAnalyses?.length
    ? a.fileAnalyses.map(
        (fa) => `- **${fa.path}** [${fa.changeType}] — *${fa.purpose}*: ${fa.whatChanged}${fa.dependencies?.length ? ` (deps: ${fa.dependencies.join(", ")})` : ""}`
      )
    : fd
      ? [
          ...(fd.added?.length ? [`- **Added (${fd.added.length}):** ${fd.added.join(", ")}`] : []),
          ...(fd.modified?.length ? [`- **Modified (${fd.modified.length}):** ${fd.modified.join(", ")}`] : []),
          ...(fd.renamed?.length ? [`- **Renamed (${fd.renamed.length}):** ${fd.renamed.join(", ")}`] : []),
          ...(fd.deleted?.length ? [`- **Deleted (${fd.deleted.length}):** ${fd.deleted.join(", ")}`] : []),
        ]
      : fileBlock(files(n));

  return [
    `# Commit-Level Claude Code Handoff — ${p.repo}`,
    "",
    "### Section 1: Project Identity",
    `- **Project Name:** ${p.name}`,
    `- **Repository:** \`${p.repo}\` (${repoUrl})`,
    `- **Platform:** ${n.platform} | **Technology Stack:** ${p.stack}`,
    `- **Branch:** \`${a?.branchName || "main"}\` | **Commit SHA:** \`${n.sha}\` | **Parent SHA:** \`${a?.parentSha || "unknown"}\``,
    `- **Author:** ${n.author || "unknown"} | **Commit Date:** ${dayLabel(n.date)}${n.appVersion ? ` | **App Version:** ${n.appVersion}` : ""}`,
    `- **Analysis Timestamp:** ${a?.analyzedAt ? String(a.analyzedAt).slice(0, 19) : "Not analyzed yet"}`,
    "",
    "### Section 2: Environment and Version Information",
    "- **Admin Generation Environment:** Localhost / Admin Panel — do NOT treat localhost Admin files as the target marketplace repository or production.",
    `- **GitHub Repository State:** ${repoUrl} (branch \`${a?.branchName || "main"}\`, commit \`${n.sha}\`)`,
    `- **Merge Status:** Committed on \`${a?.branchName || "main"}\`${a?.prNumber ? ` (PR #${a.prNumber})` : ""}`,
    `- **Production Deployment Status:** Deployment status: ${a?.deploymentStatus || "Unknown"}${a?.deployedSha ? ` (Deployed SHA: \`${a.deployedSha}\`)` : ""}`,
    "",
    "### Section 3: Original Development Requirement",
    `- **Original Task:** ${n.title} (${typeLabel(n.type)}${n.size === "big" ? ", major change" : ""})`,
    `- **Why Introduced:** ${a?.implementationReason || n.details || "unknown (inspect commit history / PR)"}`,
    `- **Original Commit Message:** \`${n.rawSubject}\`${msg ? `\n${msg}` : ""}`,
    ...(a?.prNumber ? [`- **Related Pull Request:** #${a.prNumber}`] : []),
    "",
    "### Section 4: Actual Implementation Analysis",
    ...(incomplete ? ["> **Notice:** Code analysis incomplete — inspect the original GitHub commit before implementation.", ""] : []),
    `- **What Was Implemented:** ${a?.implementationSummary || n.title}`,
    `- **How It Works:** ${a?.technicalHow || `Inspect commit \`${n.sha}\` and the files in Section 5.`}`,
    `- **Interaction With Existing Functionality:** ${a?.reusedFunctionality || "Verify shared modules and callers in the touched directories."}`,
    "",
    "### Section 5: Exact File-Level Analysis",
    ...(perFile.length ? perFile : ["Code analysis incomplete — inspect the original GitHub commit before implementation."]),
    ...(a?.diffSnippet ? ["", "**Key Scrubbed Diff Context:**", "```diff", a.diffSnippet, "```"] : []),
    "",
    "### Section 6: Architecture and Dependencies",
    `- **Frontend Components:** ${a?.componentsTouched?.length ? a.componentsTouched.join(", ") : "None detected in diff"}`,
    `- **Backend Services / APIs:** ${a?.apisTouched?.length ? a.apisTouched.join(", ") : "None detected in diff"}`,
    `- **Database Dependencies / Migrations:** ${a?.dbTouched?.length ? a.dbTouched.join(", ") : "None detected in diff"}`,
    `- **Dependencies Added / Config:** ${a?.dependenciesAdded?.length ? a.dependenciesAdded.join(", ") : "None detected"}`,
    "",
    "### Section 7: Current Implementation Status",
    `- **Status:** ${a?.status === "analyzed" ? "Implemented but not verified" : "Unknown"}`,
    "",
    "### Section 8: Testing and Verification",
    `- **Build:** Not verified | **TypeScript:** Not verified | **ESLint:** Not verified | **Unit/Integration/E2E:** ${a?.testingStatus || "Not verified"} | **Deployment Verification:** ${a?.deploymentStatus || "Unknown"}`,
    "",
    "### Section 9: Known Issues and Limitations",
    `- ${a?.behaviorChanged || "No confirmed issues recorded; investigate edge cases in the live repository."}`,
    "",
    "### Section 10: Related Development History",
    `- Reference commit \`${n.sha}\` (${dayLabel(n.date)}). Check related commits in the same module/PR before editing.`,
    "",
    "### Section 11: Future Development Context",
    `- Investigate and extend from the files in Section 5; reuse existing helpers/APIs, do not duplicate logic, and preserve existing workflows.`,
    "",
    "### Section 12: New Task",
    task || TASK_PLACEHOLDER,
    "",
    "### Section 13: Claude Code Execution Instructions",
    `1. Verify the current repository (\`${p.repo}\`) and active branch (\`git status\`, \`git branch\`).`,
    `2. Inspect commit \`${n.sha}\` (\`git show ${sha}\`) and read all relevant files in the live repository.`,
    "3. Compare this supplied context with live source code; if they differ, **the live repository takes priority**.",
    "4. Understand dependencies before changing anything and prepare a targeted implementation plan.",
    "5. Reuse existing components, helpers, APIs, and business logic; avoid duplicate implementations and modify only necessary files.",
    "6. Never expose tokens, credentials, or secret environment variable values.",
    `7. ${p.check}`,
    "8. Execute relevant tests, lint, type-checks, and build checks, and report exact files changed and actual verification results.",
  ].join("\n");
}

/** Detailed combined platform prompt: full chronological context, where each change lives, technical notes, and continuation playbook. */
function platformPrompt(platform, rows, { from, to, task }) {
  const p = PROJECT[platform];
  const allFiles = [...new Set(rows.flatMap((n) => files(n)))];
  const changes = rows.flatMap((n, i) => {
    const a = n.analysis;
    return [
      `### ${i + 1}. ${n.title} (\`${n.sha.slice(0, 7)}\` · ${typeLabel(n.type)}${n.size === "big" ? ", Major" : ""} · ${dayLabel(n.date)})`,
      `- **Original Commit:** \`${n.rawSubject}\`${n.author ? ` by ${n.author}` : ""}`,
      `- **What & Why:** ${a?.implementationSummary || n.details || n.title}`,
      ...(a?.technicalHow ? [`- **How It Works:** ${a.technicalHow}`] : []),
      ...(a?.apisTouched?.length ? [`- **APIs / Services:** ${a.apisTouched.join(", ")}`] : []),
      ...(a?.dbTouched?.length ? [`- **DB / Migrations:** ${a.dbTouched.join(", ")}`] : []),
      ...(files(n).length ? [`- **Files Changed:** ${files(n).slice(0, 15).join(", ")}${files(n).length > 15 ? ` (+${files(n).length - 15} more)` : ""}`] : []),
      "",
    ];
  });
  return [
    `# Platform Development Handoff Prompt — ${p.repo}`,
    "",
    "## 1. Project & Repository Overview",
    `- **Repository:** \`${p.repo}\` (${p.name})`,
    `- **Technology Stack:** ${p.stack}`,
    `- **Timeframe & Scope:** ${range(from, to)} (${plural(rows.length, "change")}, ${allFiles.length} unique file(s) touched)`,
    "",
    "## 2. Detailed Chronological Development History",
    ...changes,
    "## 3. Consolidated File Map Across These Changes",
    ...(allFiles.length ? allFiles.slice(0, 60).map((f) => `- ${f}`) : ["- Inspect commit SHAs above with `git show --stat <sha>`."]),
    ...(allFiles.length > 60 ? [`- ...and ${allFiles.length - 60} more files`] : []),
    "",
    "## 4. Your New Task (Continue Development From Here)",
    task || TASK_PLACEHOLDER,
    "",
    "## 5. Step-by-Step Instructions for Claude",
    "1. **Inspect Live Repository First:** Run `git status` and `git show <sha>` on relevant commits above, and read the touched files before editing. Live code takes priority over this summary.",
    "2. **Understand & Reuse:** Follow existing architectural patterns, reuse existing components/services/helpers, and avoid creating duplicate implementations.",
    "3. **Preserve Existing Functionality:** Keep every feature listed above working; scope changes strictly to the new task.",
    "4. **Security:** Never expose or hard-code credentials, tokens, or environment variable values.",
    `5. **Testing & Verification:** ${p.check}`,
    "6. **Final Report:** Run build/tests, list exact files modified and why, report verification results, and state any remaining work.",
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

function ChangeCard({ note, prompt, isSuperAdmin = false, relatedTasks = [] }) {
  const [open, setOpen] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [showRelated, setShowRelated] = useState(false);
  const [pending, startTransition] = useTransition();
  const { notify } = useToast();
  const count = files(note).length;
  const a = note.analysis;

  const regenerate = () => {
    startTransition(async () => {
      const res = await triggerDevAnalysisAction({ platform: note.platform, repo: note.repo, commitSha: note.sha });
      if (res?.ok && res.result?.processed) {
        notify?.({ tone: "success", message: `Re-analyzed ${note.sha.slice(0, 7)}. Reload to view updated analysis.` });
      } else {
        notify?.({ tone: "error", message: res?.result?.error || res?.message || "Could not re-analyze commit." });
      }
    });
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2 px-4 pt-3.5 pb-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            <PlatformBadge platform={note.platform} version={note.platform === "app" ? note.appVersion.split(" ")[0] : ""} />
            <TypeBadge type={note.type} />
            {note.size === "big" ? <span className="rounded-full bg-warning-bg px-2 py-0.5 text-[11px] font-semibold text-warning-ink">Big</span> : null}
            <Badge tone={a?.status === "analyzed" ? "success" : a?.status === "failed" ? "danger" : "warning"}>
              {a?.status ? `Analysis: ${a.status}` : "Analysis: pending"}
            </Badge>
            <Badge tone={a?.evidenceType === "code_diff" ? "info" : "neutral"}>
              {a?.evidenceType === "code_diff" ? "Diff verified" : "Code analysis incomplete"}
            </Badge>
            <Badge tone="neutral">Deploy: {a?.deploymentStatus || "Unknown"}</Badge>
            <Badge tone="neutral">Tests: {a?.testingStatus || "Not verified"}</Badge>
          </div>
          <p className="font-medium text-ink">{note.title}</p>
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-small text-ink-muted">
            <span className="font-mono">{note.repo}</span>
            <span className="inline-flex items-center gap-1 font-mono">
              <GitBranch className="size-3.5" aria-hidden /> {a?.branchName || "main"}
            </span>
            <span className="font-mono">{note.sha.slice(0, 7)}</span>
            {note.author ? <span>{note.author}</span> : null}
            <span className="inline-flex items-center gap-1">
              <FileCode2 className="size-3.5" aria-hidden />
              {count ? plural(count, "file") : "Files not recorded"}
            </span>
            {a?.analyzedAt ? <span>Analyzed: {String(a.analyzedAt).slice(0, 16)}</span> : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="ghost" onClick={() => setShowAnalysis((v) => !v)} aria-expanded={showAnalysis}>
            <Code2 className="size-3.5" aria-hidden /> Code Analysis
          </Button>
          {relatedTasks.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setShowRelated((v) => !v)} aria-expanded={showRelated}>
              Related ({relatedTasks.length})
            </Button>
          )}
          {isSuperAdmin && (
            <Button size="sm" variant="ghost" loading={pending} onClick={regenerate} title="Re-analyze this commit from GitHub">
              <RefreshCw className="size-3.5" aria-hidden />
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => downloadText(`prompt-${note.sha.slice(0, 7)}.md`, prompt)} title="Download prompt as Markdown">
            <Download className="size-3.5" aria-hidden />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            {open ? "Less" : "Full prompt"}
            <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
          </Button>
          <CopyButton text={prompt} />
        </div>
      </div>

      {showAnalysis && (
        <div className="mx-4 mb-3 space-y-1.5 rounded-lg border border-line bg-surface-muted p-3 text-xs">
          <p><strong className="text-ink">What changed:</strong> {a?.implementationSummary || "Code analysis incomplete — run analysis or inspect commit in GitHub."}</p>
          <p><strong className="text-ink">How it works:</strong> {a?.technicalHow || "No diff breakdown recorded yet."}</p>
          {a?.fileAnalyses?.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-4 text-ink-soft">
              {a.fileAnalyses.slice(0, 8).map((fa) => (
                <li key={fa.path}><span className="font-mono">{fa.path}</span> [{fa.changeType}] — {fa.whatChanged}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {showRelated && relatedTasks.length > 0 && (
        <div className="mx-4 mb-3 space-y-1 rounded-lg border border-line bg-surface-muted p-3 text-xs">
          <p className="font-semibold text-ink">Related Tasks &amp; Commits</p>
          {relatedTasks.map((rt) => (
            <div key={rt.id} className="text-ink-soft">
              <strong>{rt.title}</strong> ({rt.status}) — Commits: {rt.commitShas.map((s) => s.slice(0, 7)).join(", ")}
            </div>
          ))}
        </div>
      )}

      <div className="px-4 pb-4">
        <PromptBox text={prompt} short={!open} />
      </div>
    </Card>
  );
}

export function PromptsView({ rows, params, from, to, today, weekAgo, total, truncated, initialContext = null, isSuperAdmin = false }) {
  const [task, setTask] = useState("");
  const [find, setFind] = useState("");
  const t = task.trim();

  const shown = useMemo(() => {
    if (!find.trim()) return rows;
    return rows.filter((n) => smartMatch([n.title, n.details, n.rawSubject, n.sha, n.author, ...files(n)], find));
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
            <SmartSearchField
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

      <DevContextPanel
        initialContext={initialContext}
        initialPlatform={params.platform || "website"}
        task={t}
        isSuperAdmin={isSuperAdmin}
      />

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
                <ChangeCard
                  key={n.id}
                  note={n}
                  prompt={prompts.get(n.id)}
                  isSuperAdmin={isSuperAdmin}
                  relatedTasks={(initialContext?.tasks ?? []).filter((tk) => tk.commitShas?.includes(n.sha))}
                />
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
