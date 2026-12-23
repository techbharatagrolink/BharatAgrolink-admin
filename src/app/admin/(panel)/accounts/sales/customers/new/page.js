import { checkPermission } from "@/lib/auth/session";
import { getPurchaseMeta } from "@/lib/services/admin/finance-purchases";
import { PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { CustomerForm } from "@/components/admin/finance/sales/sales-tools";

export const metadata = { title: "New Customer" };

export default async function NewCustomerPage() {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "add");
  if (!allowed) return (<><PageHeader title="New Customer" /><PermissionDenied module="Accounts" /></>);
  const pmeta = await getPurchaseMeta(user);
  return (
    <>
      <PageHeader title="New Customer" description="For buyers outside the marketplace (e.g. an advertiser paying by UPI). Sellers are added by themselves from the seller profiles." />
      <Card className="p-5"><CustomerForm states={pmeta.ok ? pmeta.data.states : []} /></Card>
    </>
  );
}
