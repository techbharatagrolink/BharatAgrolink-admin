import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getTrialBalance } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS, BOOKS_PERMISSION, BooksTable, BooksTabs, CLASS_LABEL, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "Trial Balance" };

const ORDER = ["asset", "liability", "equity", "income", "expense"];

export default async function TrialBalancePage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Trial Balance" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getTrialBalance(params, user);
  const d = result.ok ? result.data : null;

  return (
    <>
      <PageHeader title="Trial Balance" description="Posted balance of every account up to the chosen date. Total debits must equal total credits." />
      <BooksTabs active="trial-balance" />
      <Card>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <label className="text-xs text-ink-muted">As of<Input type="date" name="asOf" defaultValue={params.asOf ?? ""} className="mt-1 w-40" /></label>
          <Button type="submit" size="sm">Apply</Button>
          {d && (
            <span className="ml-auto flex items-center gap-2 text-xs text-ink-muted">
              As of {formatDate(d.asOf)}
              <Badge tone={d.balanced ? "success" : "danger"}>{d.balanced ? "Balanced" : "NOT balanced"}</Badge>
            </span>
          )}
        </form>
        {!result.ok ? (
          <div className="p-4"><Notice tone="warning">{result.message}</Notice></div>
        ) : d.rows.length === 0 ? (
          <EmptyState title="No posted balances" description="Nothing has been posted up to this date yet." />
        ) : (
          <BooksTable>
            <thead>
              <tr>
                <th className={th}>Code</th>
                <th className={th}>Account</th>
                <th className={thR}>Debit (₹)</th>
                <th className={thR}>Credit (₹)</th>
              </tr>
            </thead>
            <tbody>
              {ORDER.map((cls) => {
                const rows = d.rows.filter((r) => r.accountClass === cls);
                if (!rows.length) return null;
                return [
                  <tr key={`h-${cls}`} className="bg-surface/60"><td className={cn(td, "font-semibold")} colSpan={4}>{CLASS_LABEL[cls]}</td></tr>,
                  ...rows.map((r) => (
                    <tr key={r.accountId}>
                      <td className={cn(td, "tabular text-ink-muted")}>{r.code}</td>
                      <td className={td}>
                        <Link href={`${BOOKS}/general-ledger?accountId=${r.accountId}&to=${d.asOf}`} className="hover:text-brand-700 hover:underline">{r.name}</Link>
                      </td>
                      <td className={tdR}><Amount value={r.debit} /></td>
                      <td className={tdR}><Amount value={r.credit} /></td>
                    </tr>
                  )),
                ];
              })}
              <tr className="font-semibold">
                <td className={td} colSpan={2}>Total</td>
                <td className={tdR}><Amount value={d.totalDebit} /></td>
                <td className={tdR}><Amount value={d.totalCredit} /></td>
              </tr>
            </tbody>
          </BooksTable>
        )}
      </Card>
    </>
  );
}
