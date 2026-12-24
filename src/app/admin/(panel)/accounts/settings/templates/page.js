import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getTemplateTypes, getTemplates, previewTemplate } from "@/lib/services/admin/finance-templates";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { NewTemplateButton, TemplateGallery } from "@/components/admin/finance/templates/template-gallery";
import { TEMPLATES_BASE } from "@/components/admin/finance/templates/template-paths";

export const metadata = { title: "Templates" };

/*
 * Accounts > Settings > Templates, laid out like Zoho Books' PDF Templates: the document types on the left; the
 * templates of the chosen type as cards (Default badge, Edit and the gear menu on hover) and the "New Template" card.
 */

const STATUSES = { all: "All", active: "Active", inactive: "Inactive" };

export default async function TemplatesPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Templates" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const typesResult = await getTemplateTypes(user);
  if (!typesResult.ok) return (<><PageHeader title="Templates" /><Notice tone="warning">{typesResult.message}</Notice></>);
  const types = typesResult.data;
  const current = types.find((t) => t.key === sp.type) ?? types.find((t) => t.key === "invoice") ?? types[0];
  const status = STATUSES[sp.status] ? sp.status : "all";
  const list = await getTemplates(current.key, status, user);
  const templates = list.ok ? list.data : [];
  const [html, galleryHtml] = await Promise.all([
    Promise.all(templates.map((t) => previewTemplate({ id: t.id }, user).then((r) => (r.ok ? r.html : "")))),
    Promise.all(current.gallery.map((g) => previewTemplate({ type: current.key, layout: g.layout }, user).then((r) => (r.ok ? r.html : "")))),
  ]);
  const canEdit = can(user, BOOKS_PERMISSION, "edit");
  const href = (extra) => {
    const q = new URLSearchParams({ type: current.key, ...(status !== "all" ? { status } : {}), ...extra });
    return `${TEMPLATES_BASE}?${q}`;
  };

  return (
    <div className="-mx-3 -mt-5 flex min-h-[calc(100vh-4rem)] bg-white sm:-mx-5 lg:-mx-6">
      <aside className="hidden w-[215px] shrink-0 border-r border-[#ebeaf2] bg-[#fbfbfd] lg:block">
        <h2 className="px-5 pb-3 pt-5 text-[19px] font-medium text-ink">Templates</h2>
        <nav>
          {types.map((t) => (
            <Link key={t.key} href={`${TEMPLATES_BASE}?type=${t.key}`}
              className={cn("block px-5 py-2 text-[13.5px] text-ink hover:bg-[#f0f1f6]", t.key === current.key && "border-y border-[#ebeaf2] bg-[#f0f1f6]")}>
              {t.label}
            </Link>
          ))}
        </nav>
      </aside>
      <section className="min-w-0 flex-1">
        <div className="flex items-center justify-between border-b border-[#ebeaf2] px-5 py-4">
          <h1 className="text-[19px] font-medium text-ink">{current.label.replace(/s$/, "")} Templates</h1>
          {canEdit && <NewTemplateButton type={current.key} gallery={current.gallery} galleryHtml={galleryHtml} />}
        </div>
        <div className="border-b border-[#ebeaf2] bg-[#f9f9fb] px-5 py-2.5">
          <details className="relative inline-block">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded border border-[#d6d6e0] bg-white px-3 py-1.5 text-[13px] text-ink">
              Status : {STATUSES[status]} <ChevronDown className="size-3.5" />
            </summary>
            <div className="absolute left-0 z-30 mt-1 w-36 rounded-md border border-line bg-white py-1 shadow-lg">
              {Object.entries(STATUSES).map(([k, label]) => (
                <Link key={k} href={href(k !== "all" ? { status: k } : { status: "" })} className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">{label}</Link>
              ))}
            </div>
          </details>
        </div>
        <div className="px-5 py-5">
          {!list.ok && <Notice tone="warning">{list.message}</Notice>}
          {!current.printed && (
            <Notice tone="info" className="mb-4">{current.label} are not printed from Accounts yet; the default template here will be used once they are.</Notice>
          )}
          <TemplateGallery type={current.key} templates={templates} html={html} gallery={current.gallery} galleryHtml={galleryHtml}
            canEdit={canEdit} canDelete={can(user, BOOKS_PERMISSION, "delete")} />
        </div>
      </section>
    </div>
  );
}
