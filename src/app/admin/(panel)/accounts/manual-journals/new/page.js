import { checkPermission } from "@/lib/auth/session";
import { getAccounts } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { JournalEditForm } from "@/components/admin/finance/books/journal-edit-form";
import { BOOKS, BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "New Journal" };

const todayIst = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

export default async function NewManualJournalPage() {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="New Journal" /><PermissionDenied module="Books" /></>);
  const back = <ButtonLink href={`${BOOKS}/manual-journals`}>Back</ButtonLink>;
  if (!user.role?.superAdmin) return (<><PageHeader title="New Journal" actions={back} /><Notice tone="warning">Only a Super Admin can post a manual journal.</Notice></>);
  const accounts = await getAccounts({}, user);
  if (!accounts.ok) return (<><PageHeader title="New Journal" actions={back} /><Notice tone="warning">{accounts.message}</Notice></>);
  const postable = (accounts.data ?? []).filter((a) => !a.isGroup && a.isActive).map((a) => ({ id: a.id, code: a.code, name: a.name }));

  return (
    <>
      <PageHeader title="New Journal" description="Debit and credit accounts by hand. Total debits must equal total credits." actions={back} />
      <JournalEditForm accounts={postable} today={todayIst()} />
    </>
  );
}
