import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen, Info, Keyboard, Mail } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { navigation } from "@/lib/content/admin/navigation";
import { helpTopics, shortcuts } from "@/lib/content/admin/help";
import { buildHelpIndex } from "@/lib/content/admin/help-index";
import { manualMeta, workflows } from "@/lib/content/admin/user-manual";
import { site } from "@/lib/site";
import { HelpSearch } from "@/components/admin/help/help-search";
import { C, DocFooter, DocHero, Keys, Num, SectionHead, WRAP } from "@/components/admin/help/doc";

export const metadata = { title: "Help & Guide" };

/*
 * Help & Guide: the help centre's front page, in the User Manual's navy / gold. Search across guides, screens,
 * rules and terms; three ways to get help; the step-by-step guides as cards; the business rules of the
 * modules the reader can use; keyboard shortcuts. One column on phones, two on tablets, up to four on desktops.
 */

const LEAVES = navigation.flatMap((s) => s.items.flatMap((i) => i.children ?? [i])).filter((l) => l.href);
const canOpenHref = (user, href) => {
  const leaf = LEAVES.find((l) => l.href === href);
  if (!leaf) return true;
  return leaf.superAdminOnly ? Boolean(user.role?.superAdmin) : can(user, leaf.permission);
};
const NEW_TAB = { target: "_blank", rel: "noopener noreferrer", title: "Opens in a new tab" };

function StartCard({ icon: Icon, title, children, action, href, external }) {
  const body = (
    <>
      <span className={`mb-4 flex size-11 items-center justify-center rounded-xl ${C.navy} text-[#D9CBA0]`}>
        <Icon className="size-5" aria-hidden />
      </span>
      <span className={`mb-1.5 block text-lg font-semibold ${C.serif} ${C.head}`}>{title}</span>
      <span className={`mb-4 block flex-1 text-[14px] leading-relaxed ${C.soft}`}>{children}</span>
      {action && <span className={`inline-flex items-center gap-1 text-[14px] ${C.link}`}>{action}</span>}
    </>
  );
  const box = `group flex h-full flex-col rounded-xl border p-5 transition-colors ${C.card} ${C.line}`;
  if (!href) return <div className={box}>{body}</div>;
  return external ? (
    <a href={href} className={`${box} hover:border-[#8A6D1D]`}>
      {body}
    </a>
  ) : (
    <Link href={href} className={`${box} hover:border-[#8A6D1D]`}>
      {body}
    </Link>
  );
}

export default async function HelpPage() {
  const user = await requireAdmin();
  const topics = helpTopics.filter((t) => !t.permission || can(user, t.permission));

  return (
    <article className={`-mt-1 overflow-hidden rounded-xl border ${C.line} ${C.paper} ${C.ink}`}>
      <DocHero
        strip="Admin panel · Help"
        eyebrow="Help & Guide"
        title="How can we help?"
        sub="Search for a task, a screen or a term, or start with one of the guides below."
        meta={[
          ["Your role", user.role?.name || "—"],
          ["Task guides", workflows.length],
          ["Rule sets for you", topics.length],
        ]}
      >
        <HelpSearch items={buildHelpIndex()} />
      </DocHero>

      <main className={`${WRAP} space-y-14 pt-10 pb-16 text-[15.5px] leading-[1.65]`}>
        {/* ---------- start here ---------- */}
        <section>
          <SectionHead id="start" eyebrow="Start here" title="Three ways to get an answer" className="mb-5" />
          <div className="grid gap-4 md:grid-cols-3">
            <StartCard icon={BookOpen} title="Read the User Manual" href="/admin/help/manual" action={<>Open the manual <ArrowRight className="size-4" aria-hidden /></>}>
              Getting started in five minutes, step-by-step guides and what every screen is for, with screenshots.
            </StartCard>
            <StartCard icon={Info} title="Ask the screen you are on">
              On any screen, click <b className="font-semibold text-[#1F3B57] dark:text-[#9DB8D6]">ⓘ</b> next to the breadcrumbs at the top. It explains that screen and shows its guide.
            </StartCard>
            <StartCard icon={Mail} title="Contact tech support" href={`mailto:${site.supportEmail}`} external action={<span className="break-all">{site.supportEmail}</span>}>
              Something broken, a wrong number or missing access? Email the page address and a screenshot.
            </StartCard>
          </div>
        </section>

        {/* ---------- guides ---------- */}
        <section>
          <SectionHead id="how" eyebrow="How do I…" title="Step-by-step guides" intro="The jobs staff do most often, a few numbered steps each." className="mb-5" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {workflows.map((w, i) => (
              <div key={w.id} className={`flex flex-col rounded-xl border p-5 transition-colors hover:border-[#8A6D1D] ${C.card} ${C.line}`}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <Num>{i + 1}</Num>
                  <span className={`truncate rounded-full px-2.5 py-0.5 text-[12px] font-medium ${C.panel} ${C.soft}`}>{w.who}</span>
                </div>
                <h3 className={`mb-1 text-[17px] leading-snug font-semibold ${C.serif} ${C.head}`}>{w.title}</h3>
                <p className={`mb-4 flex-1 text-[13.5px] ${C.soft}`}>{w.steps.length} steps</p>
                <div className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t pt-3 text-[14px] ${C.line}`}>
                  <a href={`/admin/help/manual#${w.id}`} className={`inline-flex items-center gap-1 ${C.link}`}>
                    Read steps <ArrowRight className="size-3.5" aria-hidden />
                  </a>
                  {canOpenHref(user, w.href) && (
                    <Link href={w.href} {...NEW_TAB} className={`inline-flex items-center gap-1 ${C.link}`}>
                      Open screen <ArrowUpRight className="size-3.5" aria-hidden />
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- business rules ---------- */}
        {topics.length > 0 && (
          <section>
            <SectionHead id="rules" eyebrow="Know the rules" title="Business rules for your modules" intro="What the panel applies automatically in the modules your role can use. Amounts are calculated on the server." className="mb-5" />
            <div className="grid gap-4 md:grid-cols-2">
              {topics.map((t, i) => (
                <div key={t.key} className={`flex flex-col rounded-xl border ${C.card} ${C.line}`}>
                  <div className={`flex items-center gap-3 border-b px-5 py-3.5 ${C.line}`}>
                    <Num>{i + 1}</Num>
                    <h3 className={`flex-1 text-[17px] font-semibold ${C.serif} ${C.head}`}>{t.title}</h3>
                    <Link href={t.href} {...NEW_TAB} className={`inline-flex shrink-0 items-center gap-1 text-[13.5px] ${C.link}`}>
                      Open <ArrowUpRight className="size-3.5" aria-hidden />
                    </Link>
                  </div>
                  <ul className="space-y-2 px-5 py-4 text-[14px]">
                    {t.points.map((p) => (
                      <li key={p} className="flex gap-2.5">
                        <span className="mt-[8px] size-1.5 shrink-0 rounded-full bg-[#8A6D1D]" aria-hidden />
                        <span className={C.soft}>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ---------- keyboard ---------- */}
        <section>
          <SectionHead id="keys" eyebrow="Work faster" title="Keyboard shortcuts" className="mb-5" />
          <div className={`grid overflow-hidden rounded-xl border sm:grid-cols-2 ${C.card} ${C.line}`}>
            {shortcuts.map((s) => (
              <div key={s.action} className={`flex items-center gap-4 border-b px-4 py-3 sm:odd:border-r ${C.line}`}>
                <Keyboard className={`size-4 shrink-0 ${C.gold}`} aria-hidden />
                <span className="w-28 shrink-0">
                  <Keys keys={s.keys} />
                </span>
                <span className="min-w-0 text-[14px]">{s.action}</span>
              </div>
            ))}
          </div>
        </section>
      </main>

      <DocFooter>
        © {new Date().getFullYear()} {manualMeta.company}, operating Bharat Agrolink · Need more? Read the{" "}
        <Link href="/admin/help/manual" className="text-[#D9CBA0] underline underline-offset-2">
          User Manual
        </Link>
        .
      </DocFooter>
    </article>
  );
}
