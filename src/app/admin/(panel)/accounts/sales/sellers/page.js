import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getSellerBalances } from "@/lib/services/admin/finance-sales";
import { Notice, PageHeader, StatCard, StatGrid } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { rupee } from "@/components/admin/finance/purchases/purchase-parts";
import { SALES } from "@/components/admin/finance/sales/sales-parts";

export const metadata = { title: "Seller Statements" };

export default async function SellerStatementsPage() {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Seller Statements" /><PermissionDenied module="Accounts" /></>);
  const result = await getSellerBalances(user);
  const rows = result.ok ? result.data : [];
  const owed = rows.reduce((s, r) => s + r.balance, 0);
  const off = rows.filter((r) => Math.abs(r.difference) >= 1);

  return (
    <>
      <PageHeader title="Seller Statements"
        description="Each seller's account from the books: orders delivered (order value, service charge, TCS), payouts paid by UTR, and what is still owed. The same statement shows in the seller panel. 'Payout screen' is the unpaid amount the payout module shows; the two should agree." />
      {!result.ok ? <Notice tone="warning">{result.message}</Notice> : (
        <>
          <StatGrid>
            <StatCard label="Owed to sellers (books)" value={rupee(owed)} />
            <StatCard label="Sellers" value={String(rows.length)} />
            <StatCard label="Not matching the payout screen" value={String(off.length)} tone={off.length ? "warning" : undefined} />
          </StatGrid>
          <Card className="mt-4">
            <BooksTable>
              <thead>
                <tr>
                  <th className={th}>Seller</th><th className={thR}>Earned (books)</th><th className={thR}>Paid</th><th className={thR}>Owed now</th>
                  <th className={thR}>Payout screen</th><th className={th}>Check</th><th className={th}>Last entry</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan={7} className={cn(td, "py-8 text-center text-ink-muted")}>No seller entries yet.</td></tr>}
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className={td}><Link href={`${SALES}/sellers/${encodeURIComponent(r.id)}`} className="font-medium text-brand-700 hover:underline">{r.name}</Link></td>
                    <td className={tdR}><Amount value={r.earned} /></td>
                    <td className={tdR}><Amount value={r.paid} /></td>
                    <td className={cn(tdR, "font-medium")}><Amount value={r.balance} /></td>
                    <td className={tdR}><Amount value={r.pendingPayout} /></td>
                    <td className={td}>{Math.abs(r.difference) < 1 ? <Badge tone="success">Matches</Badge> : <Badge tone="warning">Off by {rupee(r.difference)}</Badge>}</td>
                    <td className={td}>{r.lastEntry ? formatDate(r.lastEntry) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </BooksTable>
          </Card>
        </>
      )}
    </>
  );
}
