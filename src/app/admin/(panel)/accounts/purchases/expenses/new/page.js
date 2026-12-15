import { checkPermission } from "@/lib/auth/session";
import { getExpense, getPurchaseMeta, getVendors } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { ExpenseForm } from "@/components/admin/finance/purchases/purchase-forms";

export const metadata = { title: "Record Expense" };

/** ?clone=<id> starts from a copy of an expense. */
export default async function NewExpensePage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "add");
  if (!allowed) return (<><PageHeader title="Record Expense" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const cloneId = Number.parseInt(sp.clone, 10) || 0;
  const [meta, vendors, source] = await Promise.all([getPurchaseMeta(user), getVendors({}, user), cloneId ? getExpense(cloneId, user) : null]);
  const failed = [meta, vendors].find((r) => !r.ok);
  const expense = source?.ok ? { ...source.data, id: undefined, journalId: null, date: undefined } : null;
  return (
    <>
      <PageHeader title="Record Expense" />
      {failed ? <Notice tone="warning">{failed.message}</Notice> : <ExpenseForm expense={expense} meta={meta.data} vendors={vendors.data ?? []} />}
    </>
  );
}
