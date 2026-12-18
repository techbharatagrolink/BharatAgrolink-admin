import Link from "next/link";
import { BookOpen, Info, Mail } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { navigation } from "@/lib/content/admin/navigation";
import { helpTopics, shortcuts } from "@/lib/content/admin/help";
import { manualMeta, workflows } from "@/lib/content/admin/user-manual";
import { site } from "@/lib/site";
import { C, DocFooter, DocHero, Keys, Num, Sched } from "@/components/admin/help/doc";

export const metadata = { title: "Help & Guide" };

/*
 * Help & Guide: the help centre's front page, in the same document style as the User Manual (navy / gold,
 * after the Seller Agreement). Where to get help, the task guides, the business rules of the modules the
 * reader can use, and the keyboard shortcuts.
 */

const LEAVES = navigation.flatMap((s) => s.items.flatMap((i) => i.children ?? [i])).filter((l) => l.href);
const canOpenHref = (user, href) => {
  const leaf = LEAVES.find((l) => l.href === href);
  if (!leaf) return true;
  return leaf.superAdminOnly ? Boolean(user.role?.superAdmin) : can(user, leaf.permission);
};

function SectionTitle({ id, children, intro }) {
  return (
    <div id={id} className="mt-12 scroll-mt-24 first:mt-0">
      <h2 className={`mb-1.5 text-2xl font-semibold ${C.serif} ${C.head}`}>{children}</h2>
      {intro && <p className={`mb-5 text-[15px] ${C.soft}`}>{intro}</p>}
    </div>
  );
}

function StartCard({ num, icon: Icon, title, children, action }) {
  return (
    <div className={`flex flex-col rounded border p-5 ${C.card} ${C.line}`}>
      <div className="mb-3 flex items-center gap-2.5">
        <Num>{num}</Num>
        <Icon className={`size-5 ${C.gold}`} aria-hidden />
      </div>
      <h3 className={`mb-1.5 text-lg font-semibold ${C.serif} ${C.head}`}>{title}</h3>
      <p className={`mb-4 flex-1 text-sm leading-relaxed ${C.soft}`}>{children}</p>
      {action}
    </div>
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
        sub="Start with the User Manual, follow a step-by-step task guide, or check the business rules for the modules you use."
        meta={[
          ["Your role", user.role?.name || "—"],
          ["Task guides", workflows.length],
          ["Rule sets for you", topics.length],
        ]}
      />

      <main className="mx-auto max-w-[1000px] px-6 pt-10 pb-16 text-[15.5px] leading-[1.65]">
        {/* ---------- start here ---------- */}
        <SectionTitle id="start" intro="Three ways to get an answer.">Start here</SectionTitle>
        <div className="grid gap-4 md:grid-cols-3">
          <StartCard
            num="1"
            icon={BookOpen}
            title="Read the User Manual"
            action={
              <Link href="/admin/help/manual" className={C.link}>
                Open the manual →
              </Link>
            }
          >
            Getting started in five minutes, step-by-step guides and what every screen in the panel is for, with screenshots.
          </StartCard>
          <StartCard num="2" icon={Info} title="Ask the screen you are on">
            On any screen, click <b className="font-semibold">ⓘ</b> next to the breadcrumbs at the top. It explains that screen and shows its step-by-step guide, if there is one.
          </StartCard>
          <StartCard
            num="3"
            icon={Mail}
            title="Contact tech support"
            action={
              <a href={`mailto:${site.supportEmail}`} className={C.link}>
                {site.supportEmail}
              </a>
            }
          >
            Something broken, a wrong number, or access you need? Email the tech team with the page address and a screenshot.
          </StartCard>
        </div>

        {/* ---------- how do I ---------- */}
        <SectionTitle id="how" intro="The jobs staff do most often. Each guide is a few numbered steps in the User Manual.">
          How do I…
        </SectionTitle>
        <Sched head={["Task", "Who", ""]} widths={[undefined, "26%", "200px"]}>
          {workflows.map((w) => (
            <tr key={w.id}>
              <td className={`font-medium ${C.head}`}>{w.title}</td>
              <td className={C.soft}>{w.who}</td>
              <td className="text-right whitespace-nowrap">
                <Link href={`/admin/help/manual#${w.id}`} className={C.link}>
                  Steps
                </Link>
                {canOpenHref(user, w.href) && (
                  <>
                    <span className={`mx-2 ${C.soft}`}>·</span>
                    <Link href={w.href} target="_blank" rel="noopener noreferrer" title="Opens in a new tab" className={C.link}>
                      Open screen ↗
                    </Link>
                  </>
                )}
              </td>
            </tr>
          ))}
        </Sched>

        {/* ---------- business rules ---------- */}
        <SectionTitle id="rules" intro="Rules the panel applies automatically in the modules your role can use. Amounts are calculated on the server.">
          Business rules for your modules
        </SectionTitle>
        <div className="grid gap-4 md:grid-cols-2">
          {topics.map((t, i) => (
            <section key={t.key} className={`flex flex-col rounded border p-5 ${C.card} ${C.line}`}>
              <h3 className={`mb-3 flex items-baseline gap-2.5 text-lg font-semibold ${C.serif} ${C.head}`}>
                <Num>{i + 1}</Num>
                {t.title}
              </h3>
              <ul className="mb-4 flex-1 space-y-1.5 text-sm">
                {t.points.map((p) => (
                  <li key={p} className="flex gap-2.5">
                    <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[#8A6D1D]" aria-hidden />
                    <span className={C.soft}>{p}</span>
                  </li>
                ))}
              </ul>
              <Link href={t.href} target="_blank" rel="noopener noreferrer" title="Opens in a new tab" className={`text-sm ${C.link}`}>
                Open screen ↗
              </Link>
            </section>
          ))}
        </div>

        {/* ---------- keyboard ---------- */}
        <SectionTitle id="keys" intro="Work faster without the mouse.">
          Keyboard shortcuts
        </SectionTitle>
        <Sched head={["Keys", "Action"]} widths={["30%"]}>
          {shortcuts.map((s) => (
            <tr key={s.action}>
              <td>
                <Keys keys={s.keys} />
              </td>
              <td>{s.action}</td>
            </tr>
          ))}
        </Sched>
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
