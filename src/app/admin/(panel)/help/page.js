import Link from "next/link";
import { BookOpen } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { helpTopics, shortcuts } from "@/lib/content/admin/help";
import { PageHeader } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

export const metadata = { title: "Help" };

export default async function HelpPage() {
  const user = await requireAdmin();
  const topics = helpTopics.filter((t) => !t.permission || can(user, t.permission));

  return (
    <>
      <PageHeader
        title="Help"
        description="Key business rules for the modules you use."
        actions={
          <Link href="/admin/help/manual" className="inline-flex h-9 items-center gap-2 rounded-md bg-brand-600 px-3.5 text-sm font-medium text-brand-fg hover:bg-brand-700">
            <BookOpen className="size-4" aria-hidden /> Open user manual
          </Link>
        }
      />
      <Link href="/admin/help/manual" className="mb-4 flex items-center gap-4 rounded-xl border-b-4 border-[#8A6D1D] bg-[#1F3B57] px-5 py-4 text-white hover:brightness-110">
        <BookOpen className="size-8 shrink-0 text-[#D9CBA0]" aria-hidden />
        <span className="min-w-0">
          <span className="block font-serif text-lg font-semibold">Admin Panel User Manual</span>
          <span className="block text-sm text-[#D8DEE6]">Everything inside the panel: every module and screen, how to use them, step-by-step guides, business rules and a glossary.</span>
        </span>
      </Link>
      <div className="grid gap-4 lg:grid-cols-2">
        {topics.map((t) => (
          <Card key={t.key}>
            <CardHeader title={t.title} actions={<Link href={t.href} className="text-small font-medium text-brand-700 hover:underline">Open</Link>} />
            <CardBody>
              <ul className="list-disc space-y-1.5 pl-4 text-sm text-ink-soft">
                {t.points.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </CardBody>
          </Card>
        ))}
        <Card>
          <CardHeader title="Keyboard shortcuts" />
          <CardBody>
            <dl className="space-y-2 text-sm">
              {shortcuts.map((s) => (
                <div key={s.action} className="flex items-center justify-between gap-3">
                  <dt className="text-ink-soft">{s.action}</dt>
                  <dd className="flex gap-1">{s.keys.map((k) => <kbd key={k} className="rounded border border-line-strong bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-ink">{k}</kbd>)}</dd>
                </div>
              ))}
            </dl>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
