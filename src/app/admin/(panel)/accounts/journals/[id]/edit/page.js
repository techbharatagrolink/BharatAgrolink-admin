import Link from "next/link";
import { redirect } from "next/navigation";
import { checkPermission } from "@/lib/auth/session";
import { getAccounts, getJournal, getJournalContacts } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { JournalEditForm } from "@/components/admin/finance/books/journal-edit-form";
import { BOOKS, BOOKS_PERMISSION, documentEditHref } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "Edit Journal" };

/*
 * Edit Journal. A posted entry opens the form. An entry that cannot change any more never ends in a bare "no":
 * a reversed entry whose hand edit replaced it goes straight to the replacement; otherwise the page offers the
 * original / current entry and "Clone as new journal" (a manual journal prefilled with these lines).
 */

function Blocked({ j, title, children, actions }) {
  return (
    <>
      <PageHeader title={title} actions={<ButtonLink href={`${BOOKS}/journals/${j.id}`}>Back to entry</ButtonLink>} />
      <Notice tone="warning" className="mb-4">{children}</Notice>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </>
  );
}

export default async function EditJournalPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Edit Journal" /><PermissionDenied module="Books" /></>);
  const { id } = await params;
  const [result, accounts, contacts] = await Promise.all([getJournal(id, user), getAccounts({}, user), getJournalContacts(user)]);
  if (!result.ok) return (<><PageHeader title="Edit Journal" actions={<ButtonLink href={`${BOOKS}/journals/${id}`}>Back to entry</ButtonLink>} /><Notice tone="warning">{result.message}</Notice></>);
  const j = result.data;
  const title = `Edit ${j.journalNo}`;
  const clone = <ButtonLink key="clone" href={`${BOOKS}/manual-journals/new?clone=${j.id}`} variant="primary">Clone as new journal</ButtonLink>;
  if (!user.role?.superAdmin) return <Blocked j={j} title={title} actions={[]}>Only a Super Admin can edit an entry.</Blocked>;

  const docHref = documentEditHref(j.document);
  if (docHref && j.status === "posted" && !j.reversedById && !j.reversesId) redirect(docHref);

  if (j.reversedById) {
    if (j.replacedBy) redirect(`${BOOKS}/journals/${j.replacedBy.id}/edit`);
    return (
      <Blocked j={j} title={title} actions={[
        <ButtonLink key="rev" href={`${BOOKS}/journals/${j.reversedById}`}>Open reversal {j.reversedByNo ?? ""}</ButtonLink>, clone,
      ]}>
        {j.journalNo} was reversed by <Link className="font-semibold underline" href={`${BOOKS}/journals/${j.reversedById}`}>{j.reversedByNo ?? `entry #${j.reversedById}`}</Link>,
        so it no longer counts in the books. To book it again (with changes), clone it as a new journal.
      </Blocked>
    );
  }
  if (j.reversesId) {
    const original = await getJournal(j.reversesId, user);
    const live = original.ok ? original.data.replacedBy : null;
    return (
      <Blocked j={j} title={title} actions={[
        live && <ButtonLink key="live" href={`${BOOKS}/journals/${live.id}/edit`} variant="primary">Edit current entry {live.journalNo}</ButtonLink>,
        <ButtonLink key="orig" href={`${BOOKS}/journals/${j.reversesId}`}>Open original {j.reversesNo ?? ""}</ButtonLink>,
        !live && <ButtonLink key="clone" href={`${BOOKS}/manual-journals/new?clone=${j.reversesId}`} variant="primary">Book the original again (clone)</ButtonLink>,
      ].filter(Boolean)}>
        {j.journalNo} is a reversal: it cancels <Link className="font-semibold underline" href={`${BOOKS}/journals/${j.reversesId}`}>{j.reversesNo ?? `entry #${j.reversesId}`}</Link>{j.narration ? ` (${j.narration})` : ""}.
        A reversal is not edited itself. {live ? `The item now stands as ${live.journalNo}; edit that.` : "If the original should count after all, clone it as a new journal."}
      </Blocked>
    );
  }
  if (j.status !== "posted") return <Blocked j={j} title={title} actions={[clone]}>This entry is {j.status}.</Blocked>;
  if (!accounts.ok) return <Blocked j={j} title={title} actions={[]}>{accounts.message}</Blocked>;
  const postable = (accounts.data ?? []).filter((a) => !a.isGroup && (a.isActive || j.lines.some((l) => l.accountId === a.id)))
    .map((a) => ({ id: a.id, code: a.code, name: a.name }));
  return <JournalEditForm journal={j} accounts={postable} contacts={contacts.ok ? contacts.data ?? [] : []} />;
}
