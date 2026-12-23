import Link from "next/link";
import { notFound } from "next/navigation";
import { checkPermission } from "@/lib/auth/session";
import { getReceipt } from "@/lib/services/admin/finance-sales";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { SALES } from "@/components/admin/finance/sales/sales-parts";
import { ReceiptForm } from "@/components/admin/finance/sales/sales-forms";

export const metadata = { title: "Edit Payment" };

export default async function EditPaymentPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION, "edit");
  if (!allowed) return (<><PageHeader title="Edit Payment" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  if (!(Number(id) > 0)) notFound();
  const res = await getReceipt(id, user);
  if (!res.ok) return (<><PageHeader title="Edit Payment" /><Notice tone="warning">{res.message}</Notice></>);
  const r = res.data;
  const back = `${SALES}/payments/${r.id}`;
  if (r.source !== "offline" || r.status !== "active") {
    return (<><PageHeader title={`Edit Payment ${r.id}`} /><Notice tone="info">
      {r.status !== "active" ? "This payment is void." : r.source === "payout" ? "This payment is the deduction in a seller payout; it follows the payout." : "This payment came through the app (Razorpay); it follows the gateway."}{" "}
      <Link href={back} className="font-semibold underline">Back to the payment</Link></Notice></>);
  }
  const invoices = r.doc ? [{ id: r.doc.id, no: r.doc.no, customer: r.customer, due: r.amount }] : [];
  const initial = { date: r.date, amount: String(Math.abs(r.amount)), mode: r.mode ?? "UPI", reference: r.reference ?? "", depositCode: r.depositCode ?? "1101", notes: r.notes ?? "" };
  return (
    <>
      <PageHeader title={`Edit Payment ${r.id}`} description={r.bankMatch ? `Matched in ${r.bankMatch.accountName}: if the date or amount changes, the bank line is matched again.` : "Saving re-posts its entry."}
        actions={<Link href={back} className="text-sm text-[#408dfb] hover:underline">Cancel</Link>} />
      <Card className="p-4"><ReceiptForm invoices={invoices} docId={r.doc?.id} initial={initial} editId={r.id} /></Card>
    </>
  );
}
