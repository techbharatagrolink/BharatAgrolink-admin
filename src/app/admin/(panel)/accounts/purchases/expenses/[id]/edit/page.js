import { checkPermission } from "@/lib/auth/session";
import { getExpense, getPurchaseMeta, getVendors } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { ExpenseForm } from "@/components/admin/finance/purchases/purchase-forms";

export const metadata = { title: "Edit Expense" };

export default async function EditExpensePage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "edit");
  if (!allowed) return (<><PageHeader title="Edit Expense" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  const [meta, vendors, expense] = await Promise.all([getPurchaseMeta(user), getVendors({ status: "all" }, user), getExpense(id, user)]);
  const failed = [meta, vendors, expense].find((r) => !r.ok);
  if (!failed && expense.data.status === "void") return (<><PageHeader title="Edit Expense" /><Notice tone="warning">A void expense cannot be edited.</Notice></>);
  return (
    <>
      <PageHeader title="Edit Expense" description="Saving reverses the old entry and posts a new one." />
      {failed ? <Notice tone="warning">{failed.message}</Notice> : <ExpenseForm expense={expense.data} meta={meta.data} vendors={vendors.data ?? []} />}
    </>
  );
}
