import { checkPermission } from "@/lib/auth/session";
import { getJournals } from "@/lib/services/admin/finance-books";
import { PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS, BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { JournalList } from "@/components/admin/finance/books/journal-list";

export const metadata = { title: "Manual Journals" };

export default async function ManualJournalsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Manual Journals" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getJournals({ ...params, source: "manual" }, user);
  return <JournalList title="All Manual Journals" base={`${BOOKS}/manual-journals`} result={result} params={params} manual canAdd={Boolean(user.role?.superAdmin)} />;
}
