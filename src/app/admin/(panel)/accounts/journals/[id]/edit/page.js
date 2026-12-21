import { redirect } from "next/navigation";
import { checkPermission } from "@/lib/auth/session";
import { getAccounts, getJournal } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { JournalEditForm } from "@/components/admin/finance/books/journal-edit-form";
import { BOOKS, BOOKS_PERMISSION, documentEditHref } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "Edit entry" };

export default async function EditJournalPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Edit entry" /><PermissionDenied module="Books" /></>);
  const { id } = await params;
  const back = <ButtonLink href={`${BOOKS}/journals/${id}`}>Back to entry</ButtonLink>;
  if (!user.role?.superAdmin) return (<><PageHeader title="Edit entry" actions={back} /><Notice tone="warning">Only a Super Admin can edit an entry.</Notice></>);
  const [result, accounts] = await Promise.all([getJournal(id, user), getAccounts({}, user)]);
  if (!result.ok) return (<><PageHeader title="Edit entry" actions={back} /><Notice tone="warning">{result.message}</Notice></>);
  const j = result.data;
  const docHref = documentEditHref(j.document);
  if (docHref) redirect(docHref);
  const blocked = j.status !== "posted" ? `This entry is ${j.status}.`
    : j.reversedById ? "This entry is already reversed; edit the entry that replaced it."
    : j.reversesId ? "This entry is a reversal; edit the original entry instead."
    : "";
  if (blocked) return (<><PageHeader title={`Edit ${j.journalNo}`} actions={back} /><Notice tone="warning">{blocked}</Notice></>);
  if (!accounts.ok) return (<><PageHeader title={`Edit ${j.journalNo}`} actions={back} /><Notice tone="warning">{accounts.message}</Notice></>);
  const postable = (accounts.data ?? []).filter((a) => !a.isGroup && (a.isActive || j.lines.some((l) => l.accountId === a.id)))
    .map((a) => ({ id: a.id, code: a.code, name: a.name }));

  return (
    <>
      <PageHeader title={`Edit ${j.journalNo}`} description="Change the date, accounts, amounts or narration of this entry." actions={back} />
      <JournalEditForm journal={j} accounts={postable} />
    </>
  );
}
