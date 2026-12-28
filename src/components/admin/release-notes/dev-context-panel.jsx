"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, Clock, Code2, Copy, Check, Download, GitCommit, History, Layers, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { generateDevPromptAction, getDevContextAction, triggerDevAnalysisAction } from "@/lib/actions/admin/release-notes";

const PLATFORMS = [
  { key: "website", label: "Website (Marketplace)" },
  { key: "app", label: "Mobile App" },
  { key: "seller", label: "Seller Panel" },
];

const CONTEXT_TABS = [
  { key: "prompt", label: "Context Prompt Generator" },
  { key: "features", label: "Features & Progress" },
  { key: "tasks", label: "Tasks & Related Commits" },
  { key: "analyses", label: "Diff Analyses" },
  { key: "issues", label: "Known Issues & History" },
];

const PROMPT_MODES = [
  { key: "continuation", label: "Future Continuation Prompt" },
  { key: "feature", label: "Feature-Level Context" },
  { key: "project", label: "Complete Repository Context" },
  { key: "combined", label: "Combined Development" },
];

export function DevContextPanel({ initialContext, initialPlatform = "website", task = "", isSuperAdmin = false }) {
  const { notify } = useToast();
  const [platform, setPlatform] = useState(initialPlatform);
  const [ctx, setCtx] = useState(initialContext);
  const [tab, setTab] = useState("prompt");
  const [mode, setMode] = useState("continuation");
  const [generated, setGenerated] = useState(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  const loadPlatform = (nextPlatform) => {
    setPlatform(nextPlatform);
    setGenerated(null);
    startTransition(async () => {
      const res = await getDevContextAction(nextPlatform);
      if (res?.ok) setCtx(res.context);
      else notify?.({ tone: "error", message: res?.message || "Could not load context." });
    });
  };

  const runAnalysis = (includeFailed = false) => {
    startTransition(async () => {
      const res = await triggerDevAnalysisAction({ platform, includeFailed, limit: 20 });
      if (!res?.ok) return notify?.({ tone: "error", message: res?.message || "Analysis failed." });
      notify?.({ tone: "success", message: `Analyzed ${res.result?.processed ?? 0} commit(s) (${res.result?.failed ?? 0} failed).` });
      const fresh = await getDevContextAction(platform);
      if (fresh?.ok) setCtx(fresh.context);
    });
  };

  const buildPrompt = (nextMode = mode) => {
    setMode(nextMode);
    startTransition(async () => {
      const res = await generateDevPromptAction({ platform, mode: nextMode, task });
      if (!res?.ok) return notify?.({ tone: "error", message: res?.message || "Could not generate prompt." });
      setGenerated(res.result);
    });
  };

  const copyPrompt = async () => {
    if (!generated?.prompt) return;
    try {
      await navigator.clipboard.writeText(generated.prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify?.({ tone: "error", message: "Could not copy prompt." });
    }
  };

  const downloadPrompt = () => {
    if (!generated?.prompt) return;
    const url = URL.createObjectURL(new Blob([generated.prompt], { type: "text/markdown;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${platform}-${generated.mode}-v${generated.contextVersion}.md` });
    a.click();
    URL.revokeObjectURL(url);
  };

  const project = ctx?.project;
  const stats = ctx?.stats ?? { total: 0, analyzed: 0, pending: 0, failed: 0 };
  const features = ctx?.features ?? [];
  const completedFeatures = features.filter((f) => f.status === "completed");
  const activeFeatures = features.filter((f) => f.status !== "completed" && f.status !== "deprecated");
  const tasks = ctx?.tasks ?? [];
  const analyses = ctx?.recentAnalyses ?? [];
  const issues = ctx?.issues ?? [];
  const snapshots = ctx?.snapshots ?? [];

  return (
    <Card className="space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <Sparkles className="size-4 text-brand-600" aria-hidden />
            Development Intelligence &amp; Context Memory
          </h2>
          <p className="text-small text-ink-muted">
            Persistent per-repository context, diff analyses, feature progress, and Claude-ready continuation prompts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {PLATFORMS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => loadPlatform(p.key)}
              disabled={pending}
              className={cn(
                "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                platform === p.key ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line bg-surface text-ink-muted hover:text-ink"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface-muted px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>
            <strong className="text-ink">Repo:</strong> <span className="font-mono">{project?.repo ?? platform}</span>
          </span>
          <span>
            <strong className="text-ink">Context:</strong> v{project?.context_version ?? 0}
          </span>
          <span className="inline-flex items-center gap-1">
            <GitCommit className="size-3.5 text-ink-muted" aria-hidden />
            <strong className="text-ink">Last SHA:</strong>{" "}
            <span className="font-mono">{project?.last_analyzed_sha ? project.last_analyzed_sha.slice(0, 7) : "none"}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-success-ink">
            <CheckCircle2 className="size-3.5" aria-hidden /> {stats.analyzed} analyzed
          </span>
          {stats.pending > 0 && (
            <span className="inline-flex items-center gap-1 text-warning-ink">
              <Clock className="size-3.5" aria-hidden /> {stats.pending} pending
            </span>
          )}
          {stats.failed > 0 && (
            <span className="inline-flex items-center gap-1 text-danger-ink">
              <AlertTriangle className="size-3.5" aria-hidden /> {stats.failed} failed
            </span>
          )}
        </div>
        {isSuperAdmin && (
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" loading={pending} onClick={() => runAnalysis(false)}>
              <RefreshCw className="size-3.5" aria-hidden /> Run Analysis
            </Button>
            {stats.failed > 0 && (
              <Button size="sm" variant="ghost" loading={pending} onClick={() => runAnalysis(true)}>
                Retry Failed
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-line pb-2" role="tablist">
        {CONTEXT_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              tab === t.key ? "bg-brand-50 text-brand-700" : "text-ink-muted hover:bg-surface-muted hover:text-ink"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "prompt" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {PROMPT_MODES.map((m) => (
                <Button key={m.key} size="sm" variant={mode === m.key && generated ? "primary" : "secondary"} loading={pending && mode === m.key} onClick={() => buildPrompt(m.key)}>
                  {m.label}
                </Button>
              ))}
            </div>
            {generated && (
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={downloadPrompt}>
                  <Download className="size-3.5" aria-hidden /> Download .md
                </Button>
                <Button size="sm" variant="primary" onClick={copyPrompt}>
                  {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                  {copied ? "Copied" : "Copy prompt"}
                </Button>
              </div>
            )}
          </div>
          {generated ? (
            <div className="space-y-1.5">
              <p className="text-xs text-ink-muted">
                Generated <strong className="text-ink">{generated.mode}</strong> prompt for <span className="font-mono">{platform}</span> (v{generated.contextVersion}
                {generated.sourceSha ? ` · SHA ${generated.sourceSha.slice(0, 7)}` : ""}).
              </p>
              <pre className="max-h-96 overflow-auto rounded-lg border border-line bg-surface-muted p-3.5 font-mono text-[12px] leading-relaxed whitespace-pre-wrap text-ink">
                {generated.prompt}
              </pre>
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-line p-4 text-center text-xs text-ink-muted">
              Enter your new requirement in &ldquo;What do you want to change now?&rdquo; above (optional) and click a prompt mode button to generate a context-aware Claude prompt.
            </p>
          )}
        </div>
      )}

      {tab === "features" && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-success-ink">Completed Features ({completedFeatures.length})</h3>
            {!completedFeatures.length ? (
              <p className="text-xs text-ink-muted">No features marked verified/completed yet.</p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {completedFeatures.map((f) => (
                  <li key={f.id} className="rounded-lg border border-line bg-surface-muted p-2">
                    <div className="font-medium text-ink">{f.feature_name}</div>
                    <div className="text-ink-muted">{f.verification_evidence || f.module_key}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-warning-ink">In-Progress / Pending ({activeFeatures.length})</h3>
            {!activeFeatures.length ? (
              <p className="text-xs text-ink-muted">No pending modules recorded yet.</p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {activeFeatures.slice(0, 12).map((f) => (
                  <li key={f.id} className="flex items-start justify-between gap-2 rounded-lg border border-line bg-surface-muted p-2">
                    <div>
                      <div className="font-medium text-ink">{f.feature_name}</div>
                      <div className="text-ink-muted">{f.verification_evidence || f.module_key}</div>
                    </div>
                    <Badge tone={f.status === "blocked" ? "danger" : "warning"}>{f.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === "tasks" && (
        <div className="space-y-2">
          {!tasks.length ? (
            <p className="text-xs text-ink-muted">No logical development tasks grouped yet. Run analysis to group commits into tasks.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {tasks.slice(0, 12).map((t) => (
                <li key={t.id} className="rounded-lg border border-line bg-surface-muted p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{t.title}</span>
                    <div className="flex items-center gap-1.5">
                      <Badge tone={t.status === "completed" ? "success" : t.status === "blocked" ? "danger" : "info"}>{t.status}</Badge>
                      <span className="text-ink-muted">{t.commitShas.length} commit(s)</span>
                    </div>
                  </div>
                  {t.actual_implementation && <p className="mt-1 whitespace-pre-line text-ink-soft">{t.actual_implementation.slice(0, 320)}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "analyses" && (
        <div className="space-y-2">
          {!analyses.length ? (
            <p className="text-xs text-ink-muted">No commit diff analyses recorded yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {analyses.slice(0, 12).map((a) => (
                <li key={a.id} className="rounded-lg border border-line bg-surface-muted p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                      <Code2 className="size-3.5 text-brand-600" aria-hidden />
                      <span className="font-mono">{a.commit_sha.slice(0, 7)}</span> · {a.release_title || a.raw_subject}
                    </span>
                    <Badge tone={a.analysis_status === "analyzed" ? "success" : a.analysis_status === "failed" ? "danger" : "warning"}>{a.analysis_status}</Badge>
                  </div>
                  {a.implementation_summary && <p className="mt-1 text-ink-soft">{a.implementation_summary}</p>}
                  {a.error_message && <p className="mt-1 text-danger-ink">Error: {a.error_message}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "issues" && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink">
              <Layers className="size-3.5" aria-hidden /> Known Issues ({issues.length})
            </h3>
            {!issues.length ? (
              <p className="text-xs text-ink-muted">No known issues recorded.</p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {issues.map((i) => (
                  <li key={i.id} className="rounded-lg border border-line bg-surface-muted p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink">{i.title}</span>
                      <Badge tone={i.severity === "critical" || i.severity === "high" ? "danger" : "warning"}>{i.severity}</Badge>
                    </div>
                    {i.description && <p className="mt-0.5 text-ink-muted">{i.description}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink">
              <History className="size-3.5" aria-hidden /> Context Snapshots ({snapshots.length})
            </h3>
            {!snapshots.length ? (
              <p className="text-xs text-ink-muted">No snapshots created yet.</p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {snapshots.map((s) => (
                  <li key={s.id} className="rounded-lg border border-line bg-surface-muted p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">v{s.context_version}</span>
                      <span className="font-mono text-ink-muted">{s.source_sha ? s.source_sha.slice(0, 7) : "—"}</span>
                    </div>
                    {s.summary && <p className="mt-0.5 text-ink-muted">{s.summary}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
