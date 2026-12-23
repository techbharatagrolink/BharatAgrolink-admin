import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getTransferAccounts } from "@/lib/services/admin/finance-banking";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS, BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { TransferForm } from "@/components/admin/finance/banking/banking-tools";

export const metadata = { title: "Transfer to Another Account" };

const todayIst = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

/* Zoho "Transfer to another account": money moved between our own bank, cash and wallet accounts (e.g. HDFC -> Shiprocket wallet). */
export default async function TransferPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "add");
  if (!allowed) return (<><PageHeader title="Transfer to Another Account" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const accounts = await getTransferAccounts(user);
  const today = todayIst();
  return (
    <>
      <PageHeader title="Transfer to Another Account" description="One entry: the account the money went to is debited, the one it left is credited. With the UTR as reference, the bank statement line matches it by itself."
        actions={<Link href={`${BOOKS}/banking`} className="text-sm text-[#408dfb] hover:underline">← Banking</Link>} />
      <Card className="p-5">
        {!accounts.ok ? <Notice tone="warning">{accounts.message}</Notice> : <TransferForm accounts={accounts.data} fromCode={sp.from} today={today} />}
      </Card>
    </>
  );
}
