import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { ArrowUpRight, Check, ChevronDown, Compass, LayoutGrid, ListChecks, ListTree, Maximize2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { navigation } from "@/lib/content/admin/navigation";
import { shortcuts } from "@/lib/content/admin/help";
import { buildHelpIndex } from "@/lib/content/admin/help-index";
import { ManualHashOpener } from "@/components/admin/help/manual-hash";
import { ManualToc } from "@/components/admin/help/manual-toc";
import { HelpSearch } from "@/components/admin/help/help-search";
import { C, DocFooter, DocHero, Keys, Num, Rich, Sched, SectionHead, WRAP } from "@/components/admin/help/doc";
import { glossary, manualMeta, rules, screenGuide, sectionIntros, tour, workflows } from "@/lib/content/admin/user-manual";

export const metadata = { title: "User Manual" };

/*
 * Admin Panel User Manual, in the Seller Agreement's navy / gold: hero with search, three "where to start"
 * cards, numbered chapters (getting started, then task guides as a step timeline) with real screenshots,
 * a directory of every screen, and the reference schedules. Screenshots have a thin border and no shadow,
 * keep their own shape (width / height read from the PNG, so nothing jumps while loading), and the tall
 * sidebar picture sits beside its text. Phone: the contents fold up and every list stacks.
 */

/** public/manual/<name>.png → { src (cache-busted), width, height }, or null when the file is missing. */
const SHOT_DIR = path.join(process.cwd(), "public", "manual");
function shot(name) {
  if (!name) return null;
  try {
    const file = path.join(SHOT_DIR, `${name}.png`);
    const head = Buffer.alloc(24);
    const fd = fs.openSync(file, "r");
    fs.readSync(fd, head, 0, 24, 0);
    fs.closeSync(fd);
    const mtime = Math.round(fs.statSync(file).mtimeMs);
    return { src: `/manual/${name}.png?v=${mtime}`, width: head.readUInt32BE(16), height: head.readUInt32BE(20) };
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
const NEW_TAB = { target: "_blank", rel: "noopener noreferrer", title: "Opens in a new tab" };

function Chapter({ id, num, kind, title, meta, children }) {
  return (
    <section id={id} className={`scroll-mt-24 border-b py-9 first:pt-0 last:border-b-0 ${C.line}`}>
      <p className={`mb-2 text-[11px] font-semibold tracking-[.08em] uppercase ${C.gold}`}>{kind}</p>
      <h2 className={`mb-4 flex items-start gap-3 text-[23px] leading-snug font-semibold sm:text-[25px] ${C.serif} ${C.head}`}>
        <Num className="mt-1">{num}</Num>
        <span>{title}</span>
      </h2>
      {meta}
      {children}
    </section>
  );
}

/**
 * Screenshot in a small browser-window frame (title bar with three dots and the screen's address): thin border,
 * no shadow, its own shape. Shown compact beside the text; click opens it full size.
 */
function Figure({ image, num, caption, address, className = "" }) {
  if (!image) return null;
  return (
    <figure className={className}>
      <a
        href={image.src}
        target="_blank"
        rel="noreferrer"
        title="Open full size"
        className={`group block overflow-hidden rounded-xl border transition-colors hover:border-[#8A6D1D] ${C.card} ${C.line}`}
      >
        <span className={`flex items-center gap-2 border-b px-3 py-2 ${C.panel} ${C.line}`}>
          <span className="flex gap-1" aria-hidden>
            <span className="size-2 rounded-full bg-[#E4A29A]" />
            <span className="size-2 rounded-full bg-[#E8CB86]" />
            <span className="size-2 rounded-full bg-[#9CCBA9]" />
          </span>
          <span className={`min-w-0 flex-1 truncate rounded-md bg-white px-2 py-0.5 text-center font-mono text-[10.5px] dark:bg-surface ${C.soft}`}>
            {address || "admin.bharatagrolink.com"}
          </span>
          <Maximize2 className={`size-3.5 shrink-0 transition-colors group-hover:text-[#8A6D1D] ${C.soft}`} aria-hidden />
        </span>
        {/* eslint-disable-next-line @next/next/no-img-element -- static manual screenshots in /public */}
        <img src={image.src} width={image.width} height={image.height} alt={caption} loading="lazy" className="block h-auto w-full" />
      </a>
      <figcaption className={`mt-2 text-[12px] leading-snug ${C.soft}`}>
        <b className={`font-semibold ${C.gold}`}>Fig. {num}</b> · {caption} · <span className="whitespace-nowrap">click to enlarge</span>
      </figcaption>
    </figure>
  );
}

function Points({ points }) {
  return (
    <ul className="space-y-2.5">
      {points.map((p) => (
        <li key={p} className="flex gap-3">
          <span className="mt-[3px] flex size-5 shrink-0 items-center justify-center rounded-full bg-[#F3F0E7] text-[#8A6D1D] dark:bg-surface-muted dark:text-[#D9B46A]">
            <Check className="size-3.5" strokeWidth={3} aria-hidden />
          </span>
          <span>
            <Rich text={p} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Task steps as a numbered timeline (gold rings joined by a hairline). */
function Steps({ steps }) {
  return (
    <ol className="space-y-4">
      {steps.map((s, i) => (
        <li key={s} className="relative flex gap-3.5">
          {i < steps.length - 1 && <span aria-hidden className="absolute top-8 -bottom-4 left-[13px] w-px bg-[#DDD8CC] dark:bg-line" />}
          <span className="relative flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-[#8A6D1D] bg-[#FBFAF7] text-[13px] font-bold text-[#8A6D1D] dark:bg-surface dark:text-[#D9B46A]">
            {i + 1}
          </span>
          <span className="pt-0.5">
            <Rich text={s} />
          </span>
        </li>
      ))}
    </ol>
  );
}

function Fold({ id, title, intro, meta, children }) {
  return (
    <details id={id} className={`group scroll-mt-24 overflow-hidden rounded-xl border ${C.card} ${C.line}`}>
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 select-none hover:bg-[#FBFAF7] sm:px-5 dark:hover:bg-surface [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className={`block font-semibold ${C.head}`}>{title}</span>
          {intro && <span className={`mt-0.5 block text-[13px] leading-snug sm:truncate ${C.soft}`}>{intro}</span>}
        </span>
        {meta && <span className={`hidden shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium sm:inline ${C.panel} ${C.soft}`}>{meta}</span>}
        <ChevronDown className={`size-4 shrink-0 transition-transform group-open:rotate-180 ${C.soft}`} aria-hidden />
      </summary>
      <div className={`border-t ${C.line}`}>{children}</div>
    </details>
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
  ].map((c) => {
    const image = shot(c.shot);
    return { ...c, image, figure: image ? ++figure : null };
  });
  const firstHow = tour.length + 1;

  const schedules = [
    { id: "schedA", mark: "A", label: "Every screen" },
    { id: "schedB", mark: "B", label: "Business rules" },
    { id: "schedC", mark: "C", label: "Glossary" },
    { id: "schedD", mark: "D", label: "Keyboard shortcuts" },
  ];
  const tocGroups = [
    { title: "Getting started", items: chapters.slice(0, tour.length).map((c) => ({ id: c.id, mark: c.num, label: c.title })) },
    { title: "How do I…", items: chapters.slice(tour.length).map((c) => ({ id: c.id, mark: c.num, label: c.title })) },
    { title: "Schedules", items: schedules.map((s) => ({ id: s.id, mark: s.mark, label: s.label })) },
  ];
  const paths = [
    { icon: Compass, title: "New to the panel?", text: `Read chapters 1–${tour.length}. Five minutes.`, href: `#${tour[0].id}` },
    { icon: ListChecks, title: "Doing a job?", text: `Chapters ${firstHow}–${chapters.length}: numbered steps and a link to the screen.`, href: `#${workflows[0].id}` },
    { icon: LayoutGrid, title: "Looking for a screen?", text: `Schedule A lists all ${allPages.length}, in sidebar order.`, href: "#schedA" },
  ];

  return (
    <article className={`-mt-1 overflow-hidden rounded-xl border ${C.line} ${C.paper} ${C.ink}`}>
      <ManualHashOpener />
      <DocHero
        strip="Admin panel · Help"
        eyebrow="Admin panel user manual"
        title="Bharat Agrolink Admin Panel Manual"
        sub="Find your way around the panel, follow the step-by-step jobs staff do every day, and see what every screen is for."
        meta={[
          ["Version", manualMeta.version],
          ["Updated", manualMeta.updated],
          ["Your role", user.role?.name || "—"],
          ["Screens you can open", `${openable} of ${allPages.length}`],
        ]}
      >
        <HelpSearch items={buildHelpIndex()} />
      </DocHero>

      {/* ---------- where to start ---------- */}
      <div className={`${WRAP} mt-8 grid gap-3 sm:grid-cols-3`}>
        {paths.map((p) => (
          <a key={p.title} href={p.href} className={`group flex gap-3.5 rounded-xl border p-4 transition-colors hover:border-[#8A6D1D] ${C.card} ${C.line}`}>
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${C.navy} text-[#D9CBA0]`}>
              <p.icon className="size-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className={`block font-semibold ${C.head} group-hover:text-[#8A6D1D]`}>{p.title}</span>
              <span className={`mt-0.5 block text-[13.5px] leading-snug ${C.soft}`}>{p.text}</span>
            </span>
          </a>
        ))}
      </div>

      <div className={`${WRAP} mt-10 mb-16 grid items-start gap-10 lg:grid-cols-[232px_minmax(0,1fr)] xl:gap-14`}>
        {/* ---------- contents: folded on phones / tablets, sticky beside the text on wide screens ---------- */}
        <details className={`group rounded-xl border lg:hidden ${C.card} ${C.line}`}>
          <summary className={`flex cursor-pointer list-none items-center gap-2.5 px-4 py-3 font-semibold select-none ${C.head} [&::-webkit-details-marker]:hidden`}>
            <ListTree className={`size-4 ${C.gold}`} aria-hidden /> Contents
            <ChevronDown className={`ml-auto size-4 transition-transform group-open:rotate-180 ${C.soft}`} aria-hidden />
          </summary>
          <div className={`border-t px-4 py-4 ${C.line}`}>
            <ManualToc groups={tocGroups} />
          </div>
        </details>
        <aside className={`hidden border-r pr-5 lg:sticky lg:top-24 lg:block lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto ${C.line}`}>
          <ManualToc groups={tocGroups} />
        </aside>

        <main className="max-w-[820px] min-w-0 text-[15.5px] leading-[1.7]">
          {/* ---------- chapters ---------- */}
          {chapters.map((c) => {
            if (c.kind === "tour") {
              const tall = c.image && c.image.height > c.image.width * 1.4;
              return (
                <Chapter key={c.id} id={c.id} num={c.num} kind="Getting started" title={c.title}>
                  <div className={c.image ? `grid items-start gap-6 ${tall ? "sm:grid-cols-[minmax(0,1fr)_180px]" : "md:grid-cols-[minmax(0,1fr)_minmax(0,320px)]"}` : ""}>
                    <Points points={c.points} />
                    <Figure image={c.image} num={c.figure} caption={c.title} className={`mx-auto w-full ${tall ? "max-w-[180px]" : "max-w-[420px]"}`} />
                  </div>
                </Chapter>
              );
            }
            const page = allPages.find((p) => p.href === c.href);
            return (
              <Chapter
                key={c.id}
                id={c.id}
                num={c.num}
                kind="Task guide"
                title={c.title}
                meta={
                  <div className="mb-5 flex flex-wrap items-center gap-2.5 text-[13.5px]">
                    <span className={`rounded-full px-2.5 py-0.5 font-medium ${C.panel} ${C.soft}`}>Who: {c.who}</span>
                    {!page || canOpen(user, page) ? (
                      <Link href={c.href} {...NEW_TAB} className={`inline-flex items-center gap-1 ${C.link}`}>
                        Open screen <ArrowUpRight className="size-3.5" aria-hidden />
                      </Link>
                    ) : (
                      <i className={C.soft}>Your role cannot open this screen</i>
                    )}
                  </div>
                }
              >
                <div className={c.image ? "grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,320px)]" : ""}>
                  <Steps steps={c.steps} />
                  <Figure image={c.image} num={c.figure} caption="The screen" address={c.href} className="mx-auto w-full max-w-[420px]" />
                </div>
              </Chapter>
            );
          })}

          {/* ---------- Schedule A: every screen ---------- */}
          <SectionHead
            id="schedA"
            eyebrow="Schedule A"
            title="Every screen"
            intro={`All ${allPages.length} screens in sidebar order. Open a section to see what each screen is for. Your administrator may rename menu items; the screens stay the same.`}
            className="mt-14 mb-5"
          />
          <div className="space-y-2.5">
            {sections.map((s) => {
              const pages = s.groups.flatMap((g) => g.pages).filter((p) => p.href);
              const mine = pages.filter((p) => canOpen(user, p)).length;
              return (
                <Fold key={s.id} id={s.id} title={s.name} intro={s.intro} meta={`${mine} of ${pages.length} open to you`}>
                  {s.groups.map((g) => (
                    <div key={g.label}>
                      {(s.groups.length > 1 || g.pages.length > 1) && (
                        <p className={`flex items-center gap-2 border-b px-4 pt-3.5 pb-2 text-[11.5px] font-semibold tracking-[.06em] uppercase sm:px-5 ${C.line} ${C.gold} ${C.paper}`}>
                          {g.label}
                          {g.sensitive && <span className="rounded-full bg-danger-bg px-2 py-0.5 text-[10px] font-semibold tracking-normal text-danger-ink normal-case">Sensitive</span>}
                        </p>
                      )}
                      <ul className="divide-y divide-[#EEEAE0] dark:divide-line">
                        {g.pages.map((page) => (
                          <li
                            key={page.key}
                            id={`screen-${page.key}`}
                            className="grid scroll-mt-28 gap-x-5 gap-y-1 px-4 py-3 transition-colors duration-700 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_auto] sm:items-baseline sm:px-5 [&.manual-flash]:bg-[#FBF1DC] dark:[&.manual-flash]:bg-[#33280f]"
                          >
                            <span className={`font-semibold ${C.head}`}>{page.label}</span>
                            <span className={`text-[14px] leading-relaxed ${C.soft}`}>{screenGuide[page.key] || "—"}</span>
                            <span className="text-[14px] sm:text-right">
                              {page.href && canOpen(user, page) ? (
                                <Link href={page.href} {...NEW_TAB} className={`inline-flex items-center gap-1 whitespace-nowrap ${C.link}`}>
                                  Open <ArrowUpRight className="size-3.5" aria-hidden />
                                </Link>
                              ) : (
                                <span className={`text-xs whitespace-nowrap italic ${C.soft}`}>No access</span>
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </Fold>
              );
            })}
          </div>

          {/* ---------- Schedule B: business rules ---------- */}
          <SectionHead id="schedB" eyebrow="Schedule B" title="Business rules" intro="Rules the panel applies automatically. Amounts are calculated on the server; nobody types them by hand." className="mt-14 mb-5" />
          <div className={`overflow-hidden rounded-xl border ${C.line}`}>
            <Sched head={["Topic", "Rule"]} widths={["32%"]}>
              {rules.map(([topic, rule]) => (
                <tr key={topic}>
                  <td className={`font-semibold ${C.head}`}>{topic}</td>
                  <td>{rule}</td>
                </tr>
              ))}
            </Sched>
          </div>

          {/* ---------- Schedule C: glossary ---------- */}
          <SectionHead id="schedC" eyebrow="Schedule C" title="Glossary" intro="Terms and abbreviations used across the panel." className="mt-14 mb-5" />
          <dl className="grid gap-2.5 sm:grid-cols-2">
            {glossary.map(([term, meaning]) => (
              <div key={term} className={`rounded-xl border px-4 py-3 ${C.card} ${C.line}`}>
                <dt className={`font-semibold ${C.serif} ${C.head}`}>{term}</dt>
                <dd className={`mt-0.5 text-[14px] leading-relaxed ${C.soft}`}>{meaning}</dd>
              </div>
            ))}
          </dl>

          {/* ---------- Schedule D: keyboard ---------- */}
          <SectionHead id="schedD" eyebrow="Schedule D" title="Keyboard shortcuts" intro="Work faster without the mouse." className="mt-14 mb-5" />
          <ul className={`divide-y overflow-hidden rounded-xl border ${C.card} ${C.line} divide-[#EEEAE0] dark:divide-line`}>
            {shortcuts.map((s) => (
              <li key={s.action} className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:gap-5">
                <span className="sm:w-40 sm:shrink-0">
                  <Keys keys={s.keys} />
                </span>
                <span className="text-[14.5px]">{s.action}</span>
              </li>
            ))}
          </ul>
        </main>
      </div>

      <DocFooter>
        © {new Date().getFullYear()} {manualMeta.company}, operating Bharat Agrolink · Manual v{manualMeta.version} · Questions? Open the <b className="text-[#D9CBA0]">?</b> menu → Contact tech support.
      </DocFooter>
    </article>
  );
}
