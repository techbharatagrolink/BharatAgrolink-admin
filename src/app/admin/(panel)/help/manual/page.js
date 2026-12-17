import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { navigation } from "@/lib/content/admin/navigation";
import { shortcuts } from "@/lib/content/admin/help";
import { basics, glossary, manualMeta, rules, screenGuide, sectionIntros, workflows } from "@/lib/content/admin/user-manual";

export const metadata = { title: "User Manual" };

/*
 * Admin Panel User Manual. Laid out like the Seller Agreement document (navy hero with a gold rule, a sticky
 * contents list, gold numbered chapters, navy-headed tables) but on the panel's theme tokens, so it reads in
 * light and dark mode. Part B is built from navigation.js, so it always lists every sidebar page in order;
 * each page shows "Open" only when the reader's role can open it.
 */

const NAVY = "bg-[#1F3B57]";
const slug = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** navigation.js → chapters: one per section (the header-less Hiring links merged into one), each with its groups. */
function moduleChapters() {
  const chapters = [];
  let general = null;
  for (const section of navigation) {
    const groups = section.items.map((item) =>
      item.children ? { label: item.label, sensitive: item.sensitive, pages: item.children } : { label: item.label, sensitive: item.sensitive, pages: [item] },
    );
    if (!section.section) {
      if (!general) chapters.push((general = { name: "Hiring", intro: sectionIntros.General, groups: [] }));
      general.groups.push(...groups);
      continue;
    }
    chapters.push({ name: section.section, intro: sectionIntros[section.section], groups });
  }
  return chapters.map((chapter, i) => ({ ...chapter, id: `b${i + 1}`, num: `B${i + 1}` }));
}

const canOpen = (user, page) => (page.superAdminOnly ? Boolean(user.role?.superAdmin) : can(user, page.permission));

function Num({ children }) {
  return <span className="shrink-0 rounded-[3px] bg-[#8A6D1D] px-2 py-[3px] font-sans text-xs font-bold text-white">{children}</span>;
}

function Chapter({ id, num, title, children, last }) {
  return (
    <section id={id} className={`scroll-mt-24 py-7 ${last ? "" : "border-b border-line"}`}>
      <h2 className="mb-3.5 flex items-baseline gap-2.5 font-serif text-[22px] font-semibold text-[#1F3B57] dark:text-[#9DB8D6]">
        {num && <Num>{num}</Num>}
        {title}
      </h2>
      {children}
    </section>
  );
}

function PartTitle({ id, children, intro }) {
  return (
    <div id={id} className="scroll-mt-24 pt-10 first:pt-0">
      <p className="text-xs font-semibold tracking-wide text-[#8A6D1D] uppercase dark:text-[#D9B46A]">{children[0]}</p>
      <h2 className="mt-1 font-serif text-[26px] font-semibold text-ink">{children[1]}</h2>
      {intro && <p className="mt-1.5 max-w-[70ch] text-body text-ink-muted">{intro}</p>}
    </div>
  );
}

function Table({ head, children, widths = [] }) {
  return (
    <div className="my-3 overflow-x-auto rounded border border-line" data-no-stack>
      <table className="w-full border-collapse text-[13.5px]">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={h} style={widths[i] ? { width: widths[i] } : undefined} className={`${NAVY} px-3 py-2.5 text-left text-xs font-semibold tracking-[.02em] text-white`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr:nth-child(even)>td]:bg-surface-muted [&>tr>td]:border-b [&>tr>td]:border-line [&>tr>td]:px-3 [&>tr>td]:py-2.5 [&>tr>td]:align-top [&>tr:last-child>td]:border-b-0">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export default async function UserManualPage() {
  const user = await requireAdmin();
  const chapters = moduleChapters();
  const allPages = chapters.flatMap((c) => c.groups.flatMap((g) => g.pages)).filter((p) => p.href);
  const openable = allPages.filter((p) => canOpen(user, p)).length;

  const toc = [
    { title: "Part A — Using the panel", id: "part-a", items: basics.map((b, i) => ({ id: b.id, label: `A${i + 1}. ${b.title}` })) },
    { title: "Part B — Module guide", id: "part-b", items: chapters.map((c) => ({ id: c.id, label: `${c.num}. ${c.name}` })) },
    { title: "Part C — How do I…", id: "part-c", items: workflows.map((w, i) => ({ id: w.id, label: `C${i + 1}. ${w.title}` })) },
    {
      title: "Schedules",
      id: "schedules",
      items: [
        { id: "sched-a", label: "Schedule A — Key business rules" },
        { id: "sched-b", label: "Schedule B — Glossary" },
        { id: "sched-c", label: "Schedule C — Keyboard shortcuts" },
      ],
    },
  ];

  return (
    <div className="-mt-1">
      {/* ---------- hero ---------- */}
      <header className={`${NAVY} overflow-hidden rounded-xl border-b-[5px] border-[#8A6D1D] px-6 pt-10 pb-8 text-white sm:px-10`}>
        <p className="mb-2.5 text-xs font-semibold tracking-wide text-[#C7B888] uppercase">Admin panel user manual</p>
        <h1 className="mb-3 font-serif text-[clamp(26px,4vw,38px)] leading-tight font-semibold">{manualMeta.title}</h1>
        <p className="mb-5 max-w-[60ch] text-[15px] text-[#D8DEE6]">
          What is inside the admin panel, what every screen is for, and how to do the everyday jobs — sellers, products, orders, shipping, sales, payouts and settings.
        </p>
        <div className="flex flex-wrap gap-x-6 gap-y-1.5 border-t border-white/20 pt-4 text-[13px] text-[#B9C3CE]">
          <span><b className="font-semibold text-white">Version</b> {manualMeta.version}</span>
          <span><b className="font-semibold text-white">Updated</b> {manualMeta.updated}</span>
          <span><b className="font-semibold text-white">Your role</b> {user.role?.name || "—"}</span>
          <span><b className="font-semibold text-white">Pages you can open</b> {openable} of {allPages.length}</span>
        </div>
      </header>

      {/* ---------- how to read ---------- */}
      <div className="mt-6 rounded-[3px] border border-l-4 border-[#C79A2E] bg-[#FBF1DC] px-4.5 py-4 text-sm text-[#7A4F00] dark:bg-[#33280f] dark:text-[#F0D08A]">
        <strong className="mb-1 block">How to use this manual</strong>
        Part A explains the panel itself. Part B lists every module in the same order as the sidebar; <b>Open</b> takes you to a screen your role can use, and <i>No access</i> means
        you need an administrator to grant it. Part C gives step-by-step guides for common jobs. Menu names may be renamed by your administrator in Menu Master; the screens stay the same.
      </div>

      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[230px_minmax(0,1fr)]">
        {/* ---------- contents ---------- */}
        <nav aria-label="Manual contents" className="border-b border-line pb-5 text-[13.5px] lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:border-r lg:border-b-0 lg:pr-5 lg:pb-0">
          <p className="mb-3 text-[11px] font-semibold tracking-[.06em] text-ink-muted uppercase">On this page</p>
          {toc.map((part) => (
            <div key={part.id} className="mb-4">
              <a href={`#${part.id}`} className="mb-1.5 block font-semibold text-ink hover:text-[#8A6D1D]">{part.title}</a>
              <ol className="space-y-1 border-l border-line pl-3">
                {part.items.map((item) => (
                  <li key={item.id}>
                    <a href={`#${item.id}`} className="block py-0.5 text-ink-soft hover:text-[#8A6D1D]">{item.label}</a>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </nav>

        <main className="min-w-0 max-w-[860px] text-[15px] leading-relaxed text-ink">
          {/* ---------- Part A ---------- */}
          <PartTitle id="part-a" intro="Signing in, finding your way around and the conventions every screen follows.">{["Part A", "Using the panel"]}</PartTitle>
          {basics.map((b, i) => (
            <Chapter key={b.id} id={b.id} num={`A${i + 1}`} title={b.title} last={i === basics.length - 1}>
              {b.paragraphs.map((p) => (
                <p key={p} className="mb-3.5 max-w-[72ch] last:mb-0">{p}</p>
              ))}
            </Chapter>
          ))}

          {/* ---------- Part B ---------- */}
          <PartTitle id="part-b" intro="Every sidebar section, group and page, in sidebar order, with what the screen is for.">{["Part B", "Module guide"]}</PartTitle>
          {chapters.map((c, ci) => (
            <Chapter key={c.id} id={c.id} num={c.num} title={c.name} last={ci === chapters.length - 1}>
              {c.intro && <p className="mb-4 max-w-[72ch] text-ink-soft">{c.intro}</p>}
              {c.groups.map((g) => (
                <div key={g.label} id={`${c.id}-${slug(g.label)}`} className="mb-5 scroll-mt-24 last:mb-0">
                  <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold tracking-[.03em] text-[#1F3B57] uppercase dark:text-[#9DB8D6]">
                    {g.label}
                    {g.sensitive && <span className="rounded-full bg-danger-bg px-2 py-0.5 text-[10px] font-semibold tracking-normal text-danger-ink normal-case">Sensitive</span>}
                  </h3>
                  <Table head={["Screen", "What it is for", ""]} widths={["26%", undefined, "84px"]}>
                    {g.pages.map((page) => {
                      const open = page.href && canOpen(user, page);
                      return (
                        <tr key={page.key}>
                          <td className="font-medium text-[#1F3B57] dark:text-[#9DB8D6]">{page.label}</td>
                          <td className="text-ink-soft">{screenGuide[page.key] || "—"}</td>
                          <td className="text-right whitespace-nowrap">
                            {open ? (
                              <Link href={page.href} className="font-medium text-brand-700 hover:underline">Open →</Link>
                            ) : (
                              <span className="text-xs text-ink-muted italic">No access</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </Table>
                </div>
              ))}
            </Chapter>
          ))}

          {/* ---------- Part C ---------- */}
          <PartTitle id="part-c" intro="Step-by-step guides for the jobs staff do most often.">{["Part C", "How do I…"]}</PartTitle>
          {workflows.map((w, i) => (
            <Chapter key={w.id} id={w.id} num={`C${i + 1}`} title={w.title} last={i === workflows.length - 1}>
              <p className="mb-3 text-sm text-ink-muted">
                <b className="font-semibold text-ink-soft">Who:</b> {w.who}
                {w.href && (
                  <>
                    {" · "}
                    <Link href={w.href} className="font-medium text-brand-700 hover:underline">Go to screen →</Link>
                  </>
                )}
              </p>
              <ol className="max-w-[72ch] list-decimal space-y-2 pl-5 marker:font-semibold marker:text-[#8A6D1D]">
                {w.steps.map((s) => <li key={s} className="pl-1">{s}</li>)}
              </ol>
            </Chapter>
          ))}

          {/* ---------- Schedules ---------- */}
          <div id="schedules" className="scroll-mt-24 pt-10">
            <div id="sched-a" className="scroll-mt-24">
              <h2 className="mb-2 font-serif text-2xl font-semibold text-[#1F3B57] dark:text-[#9DB8D6]">Schedule A — Key business rules</h2>
              <p className="mb-3 text-sm text-ink-muted">Rules the panel applies automatically. Amounts are calculated on the server; nobody types them by hand.</p>
              <Table head={["Topic", "Rule"]} widths={["28%"]}>
                {rules.map(([topic, rule]) => (
                  <tr key={topic}>
                    <td className="font-medium">{topic}</td>
                    <td className="text-ink-soft">{rule}</td>
                  </tr>
                ))}
              </Table>
            </div>

            <div id="sched-b" className="mt-9 scroll-mt-24">
              <h2 className="mb-2 font-serif text-2xl font-semibold text-[#1F3B57] dark:text-[#9DB8D6]">Schedule B — Glossary</h2>
              <p className="mb-3 text-sm text-ink-muted">Terms and abbreviations used across the panel.</p>
              <Table head={["Term", "Meaning"]} widths={["28%"]}>
                {glossary.map(([term, meaning]) => (
                  <tr key={term}>
                    <td className="font-medium">{term}</td>
                    <td className="text-ink-soft">{meaning}</td>
                  </tr>
                ))}
              </Table>
            </div>

            <div id="sched-c" className="mt-9 scroll-mt-24">
              <h2 className="mb-2 font-serif text-2xl font-semibold text-[#1F3B57] dark:text-[#9DB8D6]">Schedule C — Keyboard shortcuts</h2>
              <Table head={["Keys", "Action"]} widths={["28%"]}>
                {shortcuts.map((s) => (
                  <tr key={s.action}>
                    <td>
                      <span className="flex gap-1">
                        {s.keys.map((k) => <kbd key={k} className="rounded border border-line-strong bg-surface px-1.5 py-0.5 font-mono text-xs">{k}</kbd>)}
                      </span>
                    </td>
                    <td className="text-ink-soft">{s.action}</td>
                  </tr>
                ))}
              </Table>
            </div>
          </div>

          <p className="mt-10 border-t border-line pt-5 text-center text-xs text-ink-muted">
            © {new Date().getFullYear()} {manualMeta.company}, operating Bharat Agrolink · Manual v{manualMeta.version} · Questions? Use the ? menu → Contact tech support.
          </p>
        </main>
      </div>
    </div>
  );
}
