import Link from "next/link";
import { ChevronRight, FileText } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { CORPORATE_SITE_PAGE, getCorporatePages } from "@/lib/services/admin/corporate-site";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page";
import { ApiUnavailable, PermissionDenied } from "@/components/ui/states";
import { CorporateTabs } from "@/components/admin/cms/corporate-tabs";

export const metadata = { title: "Corporate Website · Page content" };

const TITLE = "Corporate Website";
const when = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

/** Corporate Website > Page content: the pages whose texts and cards can be edited. */
export default async function CorporatePagesPage() {
  const { user, allowed } = await checkPermission(CORPORATE_SITE_PAGE);
  if (!allowed)
    return (
      <>
        <PageHeader title={TITLE} />
        <PermissionDenied module="the corporate website" />
      </>
    );

  const data = await getCorporatePages(user);
  return (
    <>
      <PageHeader title={TITLE} description="Texts and cards of the corporate website's pages. Open a page to edit its sections, add or remove cards and change card photos. Changes show on the site within a minute." />
      <CorporateTabs active="pages" />
      {data.error ? (
        <ApiUnavailable error={data.error} what="the corporate website pages" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.pages.map((p) => (
            <Link key={p.key} href={`/admin/cms/corporate-site/pages/${p.key}`} className="group">
              <Card className="flex items-center gap-4 p-5 transition group-hover:border-brand-500 group-hover:shadow-md">
                <span className="flex size-11 items-center justify-center rounded-lg bg-surface-muted text-ink-muted">
                  <FileText className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink">{p.label}</p>
                  <p className="text-small text-ink-muted">
                    {p.path}
                    {p.updatedAt ? ` · saved ${when(p.updatedAt)}${p.updatedBy ? ` by ${p.updatedBy}` : ""}` : ""}
                  </p>
                </div>
                {p.customised ? <Badge tone="success">Edited</Badge> : <Badge tone="neutral">Original text</Badge>}
                <ChevronRight className="size-5 text-ink-muted" aria-hidden />
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
