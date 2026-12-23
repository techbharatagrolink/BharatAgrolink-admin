import { checkPermission } from "@/lib/auth/session";
import { getJournals } from "@/lib/services/admin/finance-books";
import { PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS, BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { JournalList } from "@/components/admin/finance/books/journal-list";

export const metadata = { title: "Journals" };

export default async function JournalsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Journals" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getJournals(params, user);
  return <JournalList title="All Journals" base={`${BOOKS}/journals`} result={result} params={params} canAdd={Boolean(user.role?.superAdmin)} />;
}
