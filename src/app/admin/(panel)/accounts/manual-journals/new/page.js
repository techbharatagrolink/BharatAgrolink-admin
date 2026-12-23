import { checkPermission } from "@/lib/auth/session";
import { getAccounts, getJournal, getJournalContacts } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { JournalEditForm } from "@/components/admin/finance/books/journal-edit-form";
import { BOOKS, BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "New Journal" };

const todayIst = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

export default async function NewManualJournalPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="New Journal" /><PermissionDenied module="Books" /></>);
  const back = <ButtonLink href={`${BOOKS}/manual-journals`}>Back</ButtonLink>;
  if (!user.role?.superAdmin) return (<><PageHeader title="New Journal" actions={back} /><Notice tone="warning">Only a Super Admin can post a manual journal.</Notice></>);
  const sp = await searchParams;
  const [accounts, contacts, source] = await Promise.all([
    getAccounts({}, user), getJournalContacts(user), sp.clone ? getJournal(sp.clone, user) : Promise.resolve(null),
  ]);
  const copyFrom = source?.ok ? source.data : null;
  if (!accounts.ok) return (<><PageHeader title="New Journal" actions={back} /><Notice tone="warning">{accounts.message}</Notice></>);
  const postable = (accounts.data ?? []).filter((a) => !a.isGroup && (a.isActive || copyFrom?.lines.some((l) => l.accountId === a.id))).map((a) => ({ id: a.id, code: a.code, name: a.name }));

  return <JournalEditForm accounts={postable} contacts={contacts.ok ? contacts.data ?? [] : []} today={todayIst()} copyFrom={copyFrom} />;
}
