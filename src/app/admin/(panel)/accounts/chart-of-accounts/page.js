import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getAccounts } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { AccountDialog } from "@/components/admin/finance/books/account-dialog";
import { BOOKS, BOOKS_PERMISSION, BooksTable, CLASS_LABEL, balanceText, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "Chart of Accounts" };

const ACTION_TONE = { Keep: "neutral", New: "success", Rename: "info", Review: "warning", Deactivate: "danger" };

/** Accounts in code order, each with its depth under the group headings. */
function withDepth(accounts) {
  const byCode = new Map(accounts.map((a) => [a.code, a]));
  const depth = (a, seen = 0) => (a.parentCode && byCode.has(a.parentCode) && seen < 6 ? 1 + depth(byCode.get(a.parentCode), seen + 1) : 0);
  return accounts.map((a) => ({ ...a, depth: depth(a) }));
}

export default async function AccountsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Chart of Accounts" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getAccounts(params, user);
  const superAdmin = Boolean(user.role?.superAdmin);
  const accounts = result.ok ? withDepth(result.data ?? []) : [];
  const groups = accounts.filter((a) => a.isGroup);
  const postable = accounts.filter((a) => !a.isGroup);

  return (
    <>
      <PageHeader
        title="Chart of Accounts"
        description="Our own books (task #140). COA v1 is a DRAFT until the CA signs it; names and codes can change, entries are kept."
        actions={superAdmin ? <AccountDialog groups={groups} /> : null}
      />
      
      {!result.ok ? (
        <Notice tone="warning">{result.message}</Notice>
      ) : (
        <Card>
          <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
            <label className="text-xs text-ink-muted">
              Balances as of
              <Input type="date" name="asOf" defaultValue={params.asOf ?? ""} className="mt-1 w-40" />
            </label>
            <Button type="submit" size="sm">Apply</Button>
            <span className="ml-auto text-xs text-ink-muted">
              {postable.length} accounts · {groups.length} groups · {postable.filter((a) => a.caReview).length} flagged for CA review
            </span>
          </form>
          <BooksTable>
            <thead>
              <tr>
                <th className={th}>Code</th>
                <th className={th}>Account</th>
                <th className={th}>Class / type</th>
                <th className={th}>COA v1</th>
                <th className={thR}>Balance</th>
                <th className={th} aria-label="Report" />
                {superAdmin && <th className={th} aria-label="Edit" />}
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id} className={cn(a.isGroup && "bg-surface/60", !a.isActive && "opacity-55")}>
                  <td className={cn(td, "tabular", a.isGroup && "font-semibold")}>{a.code}</td>
                  <td className={td}>
                    <div style={{ paddingLeft: `${a.depth * 16}px` }} className={cn(a.isGroup ? "font-semibold" : "")}>
                      {a.isGroup ? a.name : (
                        <Link href={`${BOOKS}/chart-of-accounts/${a.id}`} className="hover:text-[#408dfb] hover:underline">{a.name}</Link>
                      )}
                      {!a.isActive && <Badge tone="neutral" className="ml-2">Inactive</Badge>}
                      {a.caReview && <Badge tone="warning" className="ml-2">CA review</Badge>}
                    </div>
                    {a.note && !a.isGroup && <p className="mt-0.5 text-xs text-ink-muted" style={{ paddingLeft: `${a.depth * 16}px` }}>{a.note}</p>}
                  </td>
                  <td className={cn(td, "text-xs text-ink-soft")}>{CLASS_LABEL[a.accountClass]}{a.detailType ? ` · ${a.detailType}` : ""}</td>
                  <td className={td}>{a.coaAction ? <Badge tone={ACTION_TONE[a.coaAction] ?? "neutral"}>{a.coaAction}</Badge> : null}</td>
                  <td className={cn(tdR, "tabular whitespace-nowrap")}>{a.isGroup ? "" : balanceText(a.balance, a.normalBalance)}</td>
                  <td className={cn(td, "whitespace-nowrap text-xs")}>{a.isGroup && a.code !== "1219" ? null : <Link href={`${BOOKS}/general-ledger?accountId=${a.id}`} className="text-[#408dfb] hover:underline">Detail report</Link>}</td>
                  {superAdmin && <td className={td}><AccountDialog account={a} groups={groups} /></td>}
                </tr>
              ))}
            </tbody>
          </BooksTable>
        </Card>
      )}
    </>
  );
}
