import { notFound } from "next/navigation";
import { checkPermission } from "@/lib/auth/session";
import { getTemplate, getTemplateTypes, previewTemplate } from "@/lib/services/admin/finance-templates";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { TemplateEditor } from "@/components/admin/finance/templates/template-editor";

export const metadata = { title: "Edit Template" };

export default async function EditTemplatePage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "edit");
  if (!allowed) return (<><PageHeader title="Edit Template" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  if (!(Number(id) > 0)) notFound();
  const [result, types, preview] = await Promise.all([getTemplate(id, user), getTemplateTypes(user), previewTemplate({ id: Number(id) }, user)]);
  if (!result.ok) return (<><PageHeader title="Edit Template" /><Notice tone="warning">{result.message}</Notice></>);
  const t = result.data;
  const type = types.ok ? types.data.find((x) => x.key === t.type) : null;
  return <TemplateEditor key={t.id} template={t} kind={type?.kind ?? "items"} typeLabel={type?.label ?? t.type} initialHtml={preview.ok ? preview.html : ""} />;
}
