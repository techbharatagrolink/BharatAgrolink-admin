import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { ChevronDown, Expand } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { navigation } from "@/lib/content/admin/navigation";
import { shortcuts } from "@/lib/content/admin/help";
import { ManualHashOpener } from "@/components/admin/help/manual-hash";
import { glossary, manualMeta, rules, screenGuide, sectionIntros, tour, workflows } from "@/lib/content/admin/user-manual";

export const metadata = { title: "User Manual" };

/*
 * Admin Panel User Manual, laid out like the Bharat Agrolink Seller Agreement: navy identity strip, navy hero
 * with a gold rule, an amber "how to use" note, a sticky contents list, numbered chapters with gold number
 * chips and serif headings, numbered figures (real screenshots), and navy-headed schedules at the end.
 * Light mode uses the agreement's paper palette; dark mode falls back to the panel's theme tokens.
 */

const C = {
  navy: "bg-[#1F3B57]",
  deep: "bg-[#152A3E]",
  head: "text-[#1F3B57] dark:text-[#9DB8D6]",
  gold: "text-[#8A6D1D] dark:text-[#D9B46A]",
  line: "border-[#DDD8CC] dark:border-line",
  paper: "bg-[#FBFAF7] dark:bg-surface",
  panel: "bg-[#F3F0E7] dark:bg-surface-muted",
  ink: "text-[#232323] dark:text-ink",
  soft: "text-[#5B5B5B] dark:text-ink-soft",
  serif: "[font-family:'Source_Serif_4',Georgia,'Times_New_Roman',serif]",
  // Links: one deep green (agri), different from the navy headings, so anything clickable stands out.
  link: "font-semibold text-[#0B7A4B] underline decoration-[#0B7A4B]/40 underline-offset-[3px] transition-colors hover:text-[#075C38] hover:decoration-current dark:text-[#5FD39B] dark:decoration-[#5FD39B]/50 dark:hover:text-[#8BE6B9]",
  navLink: "text-[#0B7A4B] hover:text-[#075C38] hover:underline underline-offset-2 dark:text-[#5FD39B] dark:hover:text-[#8BE6B9]",
};

/** public/manual/<name>.png when it exists (with its timestamp so a re-taken picture is not served stale). */
const SHOT_DIR = path.join(process.cwd(), "public", "manual");
function shotSrc(name) {
  if (!name) return null;
  try {
    const stat = fs.statSync(path.join(SHOT_DIR, `${name}.png`));
    return `/manual/${name}.png?v=${Math.round(stat.mtimeMs)}`;
  } catch {
    return null;
  }
}

/** navigation.js → one entry per sidebar section (the header-less Hiring links merged into one). */
function moduleSections() {
  const sections = [];
  let general = null;
  for (const section of navigation) {
    const groups = section.items.map((item) => ({ label: item.label, sensitive: item.sensitive, pages: item.children ?? [item] }));
    if (!section.section) {
      if (!general) sections.push((general = { name: "Hiring", intro: sectionIntros.General, groups: [] }));
      general.groups.push(...groups);
      continue;
    }
    sections.push({ name: section.section, intro: sectionIntros[section.section], groups });
  }
  return sections.map((s, i) => ({ ...s, id: `sa-${i + 1}` }));
}

const canOpen = (user, page) => (page.superAdminOnly ? Boolean(user.role?.superAdmin) : can(user, page.permission));

/** "**bold**" in the manual text → <b>. */
function Rich({ text }) {
  return String(text)
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) => (part.startsWith("**") ? <b key={i} className="font-semibold">{part.slice(2, -2)}</b> : part));
}

function Num({ children }) {
  return <span className="shrink-0 rounded-[3px] bg-[#8A6D1D] px-2 py-[3px] font-sans text-[13px] font-bold text-white">{children}</span>;
}

/** A chapter: gold number chip + serif navy heading, separated by a hairline like the agreement's clauses. */
function Clause({ id, num, title, meta, children }) {
  return (
    <section id={id} className={`scroll-mt-24 border-b py-[30px] first:pt-0 ${C.line}`}>
      <h2 className={`mb-3.5 flex items-baseline gap-2.5 text-[22px] font-semibold ${C.serif} ${C.head}`}>
        <Num>{num}</Num>
        {title}
      </h2>
      {meta}
      {children}
    </section>
  );
}

function Figure({ name, num, caption, tall = false }) {
  const src = shotSrc(name);
  if (!src) return null;
  return (
    <figure className={`group mt-5 rounded border bg-white p-2 dark:bg-surface-muted ${C.line}`}>
      <a href={src} target="_blank" rel="noreferrer" title="Open full size" className="relative block overflow-hidden rounded-sm">
        {/* eslint-disable-next-line @next/next/no-img-element -- static manual screenshots in /public */}
        <img src={src} alt={caption} loading="lazy" className={`mx-auto block w-full object-contain object-top ${tall ? "max-h-[460px]" : "max-h-[420px]"}`} />
        <span className="absolute top-2 right-2 flex items-center gap-1 rounded bg-black/60 px-2 py-1 text-[11px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
          <Expand className="size-3" aria-hidden /> Full size
        </span>
      </a>
      <figcaption className={`px-1 pt-2 text-[12.5px] ${C.soft}`}>
        <b className={`font-semibold ${C.head}`}>Figure {num}</b> — {caption}
      </figcaption>
    </figure>
  );
}

/** Navy-headed schedule table. data-no-clean keeps the panel-wide table style from greying the header text. */
function Sched({ head, widths = [], children }) {
  return (
    <div className="overflow-x-auto" data-no-stack data-no-clean>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={h || i} style={widths[i] ? { width: widths[i] } : undefined} className={`${C.navy} px-3 py-2.5 text-left text-[12.5px] font-semibold tracking-[.02em] text-white`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody
          className={`[&>tr>td]:border-b [&>tr>td]:px-3 [&>tr>td]:py-2.5 [&>tr>td]:align-top [&>tr>td]:border-[#DDD8CC] dark:[&>tr>td]:border-line [&>tr:nth-child(even)>td]:bg-[#F3F0E7] dark:[&>tr:nth-child(even)>td]:bg-surface-muted`}
        >
          {children}
        </tbody>
      </table>
    </div>
  );
}

function SchedTitle({ id, children, intro }) {
  return (
    <div id={id} className="scroll-mt-24">
      <h2 className={`mt-11 mb-2 text-2xl font-semibold ${C.serif} ${C.head}`}>{children}</h2>
      {intro && <p className={`mb-4.5 text-[15px] ${C.soft}`}>{intro}</p>}
    </div>
  );
}

export default async function UserManualPage() {
  const user = await requireAdmin();
  const sections = moduleSections();
  const allPages = sections.flatMap((s) => s.groups.flatMap((g) => g.pages)).filter((p) => p.href);
  const openable = allPages.filter((p) => canOpen(user, p)).length;

  // Chapters are numbered straight through, like the agreement's clauses; figures likewise.
  let figure = 0;
  const chapters = [
    ...tour.map((t, i) => ({ ...t, kind: "tour", num: i + 1 })),
    ...workflows.map((w, i) => ({ ...w, kind: "how", num: tour.length + i + 1 })),
  ].map((c) => ({ ...c, figure: shotSrc(c.shot) ? ++figure : null }));
  const firstHow = tour.length + 1;

  const schedules = [
    { id: "schedA", label: "Schedule A — Every screen" },
    { id: "schedB", label: "Schedule B — Business rules" },
    { id: "schedC", label: "Schedule C — Glossary" },
    { id: "schedD", label: "Schedule D — Keyboard shortcuts" },
  ];

  return (
    <article className={`-mt-1 overflow-hidden rounded-xl border ${C.line} ${C.paper} ${C.ink}`}>
      <ManualHashOpener />
      {/* ---------- identity strip ---------- */}
      <div className={`${C.deep} flex flex-wrap items-center justify-between gap-1.5 px-6 py-3.5 text-[13px] tracking-[.02em] text-[#EDE8DA]`}>
        <span>
          <b className="font-semibold text-white">Bharat Agrolink</b> · {manualMeta.company}
        </span>
        <span className="text-[#D9CBA0]">Admin panel · Help</span>
      </div>

      {/* ---------- hero ---------- */}
      <header className={`${C.navy} border-b-[5px] border-[#8A6D1D] px-6 pt-14 pb-12 text-white`}>
        <div className="mx-auto max-w-[760px]">
          <p className="mb-2.5 text-[13px] font-semibold text-[#C7B888] uppercase">Admin panel user manual</p>
          <h1 className={`mb-3.5 text-[clamp(30px,5vw,42px)] leading-[1.15] font-semibold ${C.serif}`}>Bharat Agrolink Admin Panel Manual</h1>
          <p className="mb-5.5 max-w-[52ch] text-base text-[#D8DEE6]">How to find your way around the panel, the step-by-step jobs staff do every day, and what every screen is for.</p>
          <div className="mt-1.5 flex flex-wrap gap-x-5.5 gap-y-1.5 border-t border-white/20 pt-4 text-[13px] text-[#B9C3CE]">
            <span>
              <b className="font-semibold text-white">Version</b> {manualMeta.version}
            </span>
            <span>
              <b className="font-semibold text-white">Updated</b> {manualMeta.updated}
            </span>
            <span>
              <b className="font-semibold text-white">Your role</b> {user.role?.name || "—"}
            </span>
            <span>
              <b className="font-semibold text-white">Screens you can open</b> {openable} of {allPages.length}
            </span>
          </div>
        </div>
      </header>

      {/* ---------- how to use (the agreement's amber notice) ---------- */}
      <div className="mx-auto mt-7 max-w-[760px] px-6">
        <div className="rounded-[3px] border border-l-4 border-[#C79A2E] bg-[#FBF1DC] px-4.5 py-4 text-sm text-[#7A4F00] dark:bg-[#33280f] dark:text-[#F0D08A]">
          <strong className="mb-1.5 block">How to use this manual</strong>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              New to the panel? Read chapters <b>1–{tour.length}</b> (five minutes).
            </li>
            <li>
              Doing a specific job? Jump to chapters <b>{firstHow}–{chapters.length}</b>; each has an <b>Open screen</b> link.
            </li>
            <li>
              Looking for a screen? <b>Schedule A</b> lists all {allPages.length}, in sidebar order. <i>No access</i> means ask an administrator.
            </li>
          </ul>
        </div>
      </div>

      <div className="mx-auto mt-11 mb-20 grid max-w-[1100px] items-start gap-12 px-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        {/* ---------- contents ---------- */}
        <nav aria-label="Manual contents" className={`border-b pb-5 text-[13.5px] lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:border-r lg:border-b-0 lg:pr-5 lg:pb-0 ${C.line}`}>
          <p className={`mb-3 text-[11px] font-semibold tracking-[.06em] uppercase ${C.soft}`}>On this page</p>
          <p className={`mb-1.5 text-[11px] font-semibold tracking-[.04em] uppercase ${C.gold}`}>Getting started</p>
          <ol className="mb-3.5 columns-2 gap-5 sm:columns-3 lg:columns-1">
            {chapters.slice(0, tour.length).map((c) => (
              <li key={c.id} className="mb-1.5 break-inside-avoid">
                <a href={`#${c.id}`} className={`block py-0.5 ${C.navLink}`}>
                  {c.num}. {c.title}
                </a>
              </li>
            ))}
          </ol>
          <p className={`mb-1.5 text-[11px] font-semibold tracking-[.04em] uppercase ${C.gold}`}>How do I…</p>
          <ol className="columns-2 gap-5 sm:columns-3 lg:columns-1">
            {chapters.slice(tour.length).map((c) => (
              <li key={c.id} className="mb-1.5 break-inside-avoid">
                <a href={`#${c.id}`} className={`block py-0.5 ${C.navLink}`}>
                  {c.num}. {c.title}
                </a>
              </li>
            ))}
          </ol>
          <ol className={`mt-3.5 border-t pt-3.5 ${C.line}`}>
            {schedules.map((s) => (
              <li key={s.id} className="mb-1.5">
                <a href={`#${s.id}`} className={`block py-0.5 ${C.navLink}`}>{s.label}</a>
              </li>
            ))}
          </ol>
        </nav>

        <main className="max-w-[760px] min-w-0 text-[15.5px] leading-[1.65]">
          {/* ---------- chapters ---------- */}
          {chapters.map((c) =>
            c.kind === "tour" ? (
              <Clause key={c.id} id={c.id} num={c.num} title={c.title}>
                <ul className="max-w-[70ch] space-y-2">
                  {c.points.map((p) => (
                    <li key={p} className="flex gap-2.5">
                      <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-[#8A6D1D]" aria-hidden />
                      <span>
                        <Rich text={p} />
                      </span>
                    </li>
                  ))}
                </ul>
                {c.figure && <Figure name={c.shot} num={c.figure} caption={c.title} tall={c.shot === "sidebar"} />}
              </Clause>
            ) : (
              <Clause
                key={c.id}
                id={c.id}
                num={c.num}
                title={c.title}
                meta={
                  <p className={`mb-3.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] ${C.soft}`}>
                    <span>
                      <b className="font-semibold">Who:</b> {c.who}
                    </span>
                    {(() => {
                      const page = allPages.find((p) => p.href === c.href);
                      return !page || canOpen(user, page) ? (
                        <Link href={c.href} className={C.link}>
                          Open screen →
                        </Link>
                      ) : (
                        <i>Your role cannot open this screen</i>
                      );
                    })()}
                  </p>
                }
              >
                <ol className="max-w-[70ch] list-decimal space-y-2 pl-5 marker:font-semibold marker:text-[#8A6D1D]">
                  {c.steps.map((s) => (
                    <li key={s} className="pl-1">
                      <Rich text={s} />
                    </li>
                  ))}
                </ol>
                {c.figure && <Figure name={c.shot} num={c.figure} caption={`${c.title}: the screen`} />}
              </Clause>
            ),
          )}

          {/* ---------- Schedule A: every screen ---------- */}
          <SchedTitle id="schedA" intro={`All ${allPages.length} screens in sidebar order. Open a section to see what each screen is for. Your administrator may rename menu items; the screens stay the same.`}>
            Schedule A — Every screen
          </SchedTitle>
          <div className="space-y-2">
            {sections.map((s) => {
              const pages = s.groups.flatMap((g) => g.pages).filter((p) => p.href);
              const mine = pages.filter((p) => canOpen(user, p)).length;
              return (
                <details key={s.id} id={s.id} className={`group scroll-mt-24 rounded border bg-white dark:bg-surface ${C.line}`}>
                  <summary className="flex cursor-pointer list-none items-center gap-3 px-3.5 py-2.5 select-none [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[13px] font-semibold tracking-[.03em] uppercase ${C.head}`}>{s.name}</span>
                      {s.intro && <span className={`block truncate text-[13px] ${C.soft}`}>{s.intro}</span>}
                    </span>
                    <span className={`shrink-0 text-xs ${C.soft}`}>
                      {mine} of {pages.length} open to you
                    </span>
                    <ChevronDown className={`size-4 shrink-0 transition-transform group-open:rotate-180 ${C.soft}`} aria-hidden />
                  </summary>
                  <div className={`space-y-4 border-t px-3.5 py-3.5 ${C.line}`}>
                    {s.groups.map((g) => (
                      <div key={g.label}>
                        {(s.groups.length > 1 || g.pages.length > 1) && (
                          <p className={`mb-1.5 flex items-center gap-2 text-xs font-semibold tracking-[.04em] uppercase ${C.soft}`}>
                            {g.label}
                            {g.sensitive && <span className="rounded-full bg-danger-bg px-2 py-0.5 text-[10px] font-semibold tracking-normal text-danger-ink normal-case">Sensitive</span>}
                          </p>
                        )}
                        <Sched head={["Screen", "What it is for", ""]} widths={["30%", undefined, "92px"]}>
                          {g.pages.map((page) => (
                            <tr key={page.key} id={`screen-${page.key}`} className="scroll-mt-28 [&.manual-flash>td]:!bg-[#FBF1DC] [&>td]:transition-colors [&>td]:duration-700">
                              <td className={`font-medium ${C.head}`}>{page.label}</td>
                              <td className={C.soft}>{screenGuide[page.key] || "—"}</td>
                              <td className="text-right whitespace-nowrap">
                                {page.href && canOpen(user, page) ? (
                                  <Link href={page.href} className={C.link}>Open →</Link>
                                ) : (
                                  <span className={`text-xs italic ${C.soft}`}>No access</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </Sched>
                      </div>
                    ))}
                  </div>
                </details>
              );
            })}
          </div>

          {/* ---------- Schedule B: business rules ---------- */}
          <SchedTitle id="schedB" intro="Rules the panel applies automatically. Amounts are calculated on the server; nobody types them by hand.">
            Schedule B — Business rules
          </SchedTitle>
          <Sched head={["Topic", "Rule"]} widths={["30%"]}>
            {rules.map(([topic, rule]) => (
              <tr key={topic}>
                <td className="font-medium">{topic}</td>
                <td>{rule}</td>
              </tr>
            ))}
          </Sched>

          {/* ---------- Schedule C: glossary ---------- */}
          <SchedTitle id="schedC" intro="Terms and abbreviations used across the panel.">
            Schedule C — Glossary
          </SchedTitle>
          <Sched head={["Term", "Meaning"]} widths={["30%"]}>
            {glossary.map(([term, meaning]) => (
              <tr key={term}>
                <td className="font-medium">{term}</td>
                <td>{meaning}</td>
              </tr>
            ))}
          </Sched>

          {/* ---------- Schedule D: keyboard ---------- */}
          <SchedTitle id="schedD" intro="Work faster without the mouse.">
            Schedule D — Keyboard shortcuts
          </SchedTitle>
          <Sched head={["Keys", "Action"]} widths={["30%"]}>
            {shortcuts.map((s) => (
              <tr key={s.action}>
                <td>
                  <span className="flex flex-wrap gap-1">
                    {s.keys.map((k) => (
                      <kbd key={k} className={`rounded border bg-white px-1.5 py-0.5 font-mono text-xs dark:bg-surface ${C.line}`}>{k}</kbd>
                    ))}
                  </span>
                </td>
                <td>{s.action}</td>
              </tr>
            ))}
          </Sched>
        </main>
      </div>

      {/* ---------- footer ---------- */}
      <footer className={`${C.deep} px-6 py-7 text-center text-[12.5px] text-[#B9C3CE]`}>
        © {new Date().getFullYear()} {manualMeta.company}, operating Bharat Agrolink · Manual v{manualMeta.version} · Questions? Open the <b className="text-[#D9CBA0]">?</b> menu → Contact tech support.
      </footer>
    </article>
  );
}
