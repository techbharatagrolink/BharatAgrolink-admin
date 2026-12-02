import Link from "next/link";
import { loadSeo, rangeParams } from "@/lib/services/admin/seo";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateTime, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { IntegrationBadge, RangeNote, SeoLoadState, Unavailable, seoPage } from "@/components/admin/seo/seo-parts";
import { AiRunButton } from "@/components/admin/seo/ai-run-button";
import { ExportButton } from "@/components/data-table/export-button";

export const metadata = { title: "AI Recommendations" };

const RESULT = {
  MENTIONED: { label: "Mentioned", tone: "success" },
  NOT_MENTIONED: { label: "Not mentioned", tone: "neutral" },
  ERROR: { label: "Error", tone: "danger" },
};
const RUN = { RUNNING: "Running", SUCCESS: "Completed", PARTIAL: "Completed with errors", FAILED: "Failed" };
// Platforms whose answers can be checked from here (each with its own API key in the API .env).
const CHECKABLE = ["chatgpt", "gemini"];
const KEY_NAME = { chatgpt: "OPENAI_API_KEY", gemini: "GEMINI_API_KEY" };

/**
 * AI Recommendations (SEO & AI Search Visibility, subtasks 4, 5 and 14): does ChatGPT / Gemini
 * bring up Bharat Agrolink for farmer and buyer questions, and how often do they name
 * competitors instead? A platform stays "Not connected" until it has its own API key.
 */
export default async function SeoAiVisibilityPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const page = await seoPage({
    title: "AI Recommendations",
    description: "Whether AI assistants mention Bharat Agrolink for farmer, product and category questions, and which competitors they name.",
    range: true,
  });
  if (page.denied) return page.denied;

  const platformParam = CHECKABLE.includes(sp.platform) ? sp.platform : undefined;
  const result = await loadSeo(page.user, "ai-visibility", { ...rangeParams(sp), platform: platformParam });
  const blocked = SeoLoadState({ result, what: "AI Recommendations" });
  if (blocked)
    return (
      <>
        {page.header(null)}
        {blocked}
      </>
    );

  const d = result.data;
  const active = d.prompts.filter((p) => p.is_active);
  const running = d.runs.some((r) => r.status === "RUNNING");
  const current = d.platforms.find((p) => p.key === d.platform) ?? d.platforms[0];
  const tabHref = (key) => {
    const q = new URLSearchParams();
    for (const k of ["from", "to"]) if (sp[k]) q.set(k, sp[k]);
    q.set("platform", key);
    return `/admin/seo/ai-visibility?${q.toString()}`;
  };

  return (
    <>
      {page.header(d.range)}
      <RangeNote range={d.range} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {d.platforms.map((p) => (
          <div key={p.key} className="flex min-w-0 flex-col rounded-xl border border-line bg-surface p-3.5">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-semibold text-ink">{p.label}</p>
              <IntegrationBadge state={p.state} />
            </div>
            {p.checked ? (
              <>
                <p className="mt-2 text-[22px] font-semibold text-ink tabular">
                  {formatNumber(p.mentioned)} <span className="text-sm font-normal text-ink-muted">of {formatNumber(p.checked)} answers</span>
                </p>
                <p className="text-xs text-ink-muted">Mentioned in {p.mentionRate}% of answers checked in this period</p>
              </>
            ) : (
              <p className="mt-2 text-xs text-ink-muted">
                {p.state === "not_connected"
                  ? KEY_NAME[p.key]
                    ? `Not connected: set ${KEY_NAME[p.key]} on the API server. Other platforms' answers are never shown here.`
                    : "Not connected: no API check is set up for this platform."
                  : "No answers checked in this period."}
              </p>
            )}
            {/* Run button on the card itself, so every connected platform can be started from the top of the page. */}
            {page.canEdit && CHECKABLE.includes(p.key) && p.state !== "not_connected" ? (
              <div className="mt-auto pt-3">
                <AiRunButton platform={p.key} label={p.label} promptCount={active.length} running={p.key === current.key && running} />
              </div>
            ) : null}
          </div>
        ))}
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Share of voice in AI answers"
          description="Of the answers checked in this period: how often each platform named Bharat Agrolink vs each competitor (competitors are set in Settings)."
        />
        {d.shareOfVoice?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-xs text-ink-muted">
                <tr>
                  <th className="px-4 py-2 font-medium">Named in answers</th>
                  {d.shareOfVoice.map((s) => (
                    <th key={s.platform} className="px-3 py-2 text-right font-medium">
                      {s.label} <span className="font-normal">({formatNumber(s.answers)} answers)</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                <tr className="bg-brand-50/40">
                  <td className="px-4 py-2 font-medium text-ink">Bharat Agrolink</td>
                  {d.shareOfVoice.map((s) => (
                    <td key={s.platform} className="px-3 py-2 text-right tabular font-medium">
                      {formatNumber(s.brand.mentions)} · {s.brand.share}%
                    </td>
                  ))}
                </tr>
                {d.competitors.map((c) => (
                  <tr key={c.name}>
                    <td className="px-4 py-2 text-ink">
                      {c.name}
                      {c.domain && <span className="ml-1 text-xs text-ink-muted">{c.domain}</span>}
                    </td>
                    {d.shareOfVoice.map((s) => {
                      const x = s.competitors.find((y) => y.name === c.name);
                      return (
                        <td key={s.platform} className="px-3 py-2 text-right tabular">
                          {x ? `${formatNumber(x.mentions)} · ${x.share}%` : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Unavailable>No answers with competitor tracking in this period yet. Competitors are recorded from the next check of each platform.</Unavailable>
        )}
      </Card>

      <div className="mt-4 -mx-1 overflow-x-auto">
        <nav className="flex min-w-max gap-1 border-b border-line px-1" aria-label="AI platform">
          {d.platforms
            .filter((p) => CHECKABLE.includes(p.key))
            .map((p) => (
              <Link
                key={p.key}
                href={tabHref(p.key)}
                scroll={false}
                aria-current={p.key === current.key ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex h-9 items-center border-b-2 px-3 text-sm font-medium",
                  p.key === current.key ? "border-brand-600 text-brand-700" : "border-transparent text-ink-muted hover:text-ink"
                )}
              >
                {p.label}
              </Link>
            ))}
        </nav>
      </div>

      <Card className="mt-3">
        <CardHeader
          title={`Prompts and latest ${current.label} answers`}
          description={`${active.length} active prompts. Latest ${current.label} answer per prompt, whatever its date.`}
          actions={
            <div className="flex items-center gap-2">
              <ExportButton
                name={`seo-ai-visibility-${current.key}`}
                headers={["Prompt", "Intent", "Language", "Active", `${current.label} result`, "Position", "Competitors named", "Checked at"]}
                matrix={d.prompts.map((p) => [
                  p.prompt_text,
                  p.intent,
                  p.language,
                  p.is_active ? "Yes" : "No",
                  p.result_status ? (RESULT[p.result_status]?.label ?? p.result_status) : "Not checked",
                  p.observed_position ?? "",
                  (p.competitors ?? []).join(", "),
                  p.run_at ?? "",
                ])}
              />
              {page.canEdit && current.state !== "not_connected" ? <AiRunButton platform={current.key} label={current.label} promptCount={active.length} running={running} /> : null}
            </div>
          }
        />
        {current.state === "not_connected" && (
          <p className="border-b border-line px-4 py-2 text-xs text-ink-muted">
            {current.label} is not connected: set {KEY_NAME[current.key]} in the API server&apos;s .env and restart it.
          </p>
        )}
        {d.prompts.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="text-left text-xs text-ink-muted">
                <tr>
                  <th className="px-4 py-2 font-medium">Prompt</th>
                  <th className="px-4 py-2 font-medium">{current.label} result</th>
                  <th className="px-4 py-2 font-medium">Position</th>
                  <th className="px-4 py-2 font-medium">Competitors named</th>
                  <th className="px-4 py-2 font-medium">Evidence</th>
                  <th className="px-4 py-2 font-medium">Checked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line align-top">
                {d.prompts.map((p) => (
                  <tr key={p.id} className={p.is_active ? "" : "opacity-60"}>
                    <td className="max-w-xs px-4 py-2.5">
                      <span className="block text-ink">{p.prompt_text}</span>
                      <span className="text-xs text-ink-muted">
                        {p.intent} · {p.language === "hi" ? "Hindi" : "English"}
                        {p.is_active ? "" : " · switched off"}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      {p.result_status ? <Badge tone={RESULT[p.result_status]?.tone}>{RESULT[p.result_status]?.label}</Badge> : <span className="text-xs text-ink-muted">Not checked yet</span>}
                    </td>
                    <td className="px-4 py-2.5 text-xs">{p.observed_position ? `#${p.observed_position} in list` : "—"}</td>
                    <td className="max-w-[12rem] px-4 py-2.5 text-xs text-ink-soft">{p.competitors?.length ? p.competitors.join(", ") : "—"}</td>
                    <td className="max-w-md px-4 py-2.5 text-xs text-ink-soft">
                      {p.result_status === "ERROR" ? p.error_summary : p.evidence_snippet ? <span className="line-clamp-4">{p.evidence_snippet}</span> : "—"}
                      {p.evidence_url && (
                        <a href={p.evidence_url} target="_blank" rel="noreferrer" className="mt-1 block truncate text-brand-700 hover:underline">
                          {p.evidence_url}
                        </a>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs text-ink-muted">
                      {p.run_at ? formatDateTime(p.run_at) : "—"}
                      {p.model && <span className="block">{p.model} · API</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Unavailable>No prompts yet. Run the prompt library migration (2026-11-20-003).</Unavailable>
        )}
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader title="How this is measured" />
          <p className="px-4 py-3 text-sm text-ink-soft">{d.methodology}</p>
        </Card>
        <Card className="min-w-0">
          <CardHeader title={`Recent ${current.label} runs`} />
          {d.runs.length ? (
            <ul className="divide-y divide-line">
              {d.runs.map((r) => (
                <li key={r.id} className="px-4 py-2 text-sm">
                  <span className="block text-ink">
                    {RUN[r.status] ?? r.status} · {formatNumber(r.records_processed)} answers
                  </span>
                  <span className="block text-xs text-ink-muted">
                    {formatDateTime(r.started_at)} · {r.triggered_by === "system" ? "automatic" : "manual"}
                  </span>
                  {r.error_summary && <span className="block text-xs text-danger-ink">{r.error_summary}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <Unavailable>No run yet. The first run is started by hand; after that it repeats automatically (interval in Settings).</Unavailable>
          )}
        </Card>
      </div>
    </>
  );
}
