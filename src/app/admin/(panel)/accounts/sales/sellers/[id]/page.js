import { checkPermission } from "@/lib/auth/session";
import { getSellerInvoiceFiles, getSellerStatement } from "@/lib/services/admin/finance-sales";
import { PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { InvoiceFiles } from "@/components/admin/finance/purchases/invoice-files";
import { SALES } from "@/components/admin/finance/sales/sales-parts";
import { SellerStatementView } from "@/components/admin/finance/sales/seller-statement-view";

export const metadata = { title: "Seller Statement" };

export default async function SellerStatementPage({ params, searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Seller Statement" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  const sp = await searchParams;
  const vendorId = decodeURIComponent(id);
  const [result, files] = await Promise.all([getSellerStatement(vendorId, sp, user), getSellerInvoiceFiles(vendorId, user)]);
  const seller = result.ok ? result.data.seller : null;
  const base = `${SALES}/sellers/${encodeURIComponent(vendorId)}`;
  return (
    <>
      <PageHeader title={seller ? `Statement: ${seller.name}` : "Seller Statement"}
        description={`${seller?.gstin ? `GSTIN ${seller.gstin} · ` : ""}From the books: every delivered order, its service charge and TCS, every payout by UTR, and the balance still owed. The seller sees the same statement in the seller panel.`} />
      <SellerStatementView result={result} sp={sp} base={base} exportHref={`${base}/export`} />
      <InvoiceFiles rows={files.ok ? files.data : []} className="mt-4" />
    </>
  );
}
