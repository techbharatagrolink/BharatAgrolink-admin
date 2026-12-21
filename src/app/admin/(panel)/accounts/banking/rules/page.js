import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getAccounts } from "@/lib/services/admin/finance-books";
import { getBankRules } from "@/lib/services/admin/finance-banking";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PermissionDenied } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { BOOKS, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { RuleForm, RuleToggle } from "@/components/admin/finance/banking/banking-forms";

export const metadata = { title: "Bank rules" };

const DIR = { debit: "Money out", credit: "Money in", any: "Both" };

export default async function BankRulesPage() {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Bank rules" /><PermissionDenied module="Accounts" /></>);
  const [rules, accounts] = await Promise.all([getBankRules(user), getAccounts({}, user)]);
  const list = rules.ok ? rules.data ?? [] : [];
  const postable = accounts.ok ? (accounts.data ?? []).filter((a) => !a.isGroup && a.isActive) : [];

  return (
    <>
      <div className="mb-2 text-sm"><Link href={`${BOOKS}/banking`} className="text-[#408dfb] hover:underline">← Banking</Link></div>
      <PageHeader title="Bank rules" description="A bank line that matches no entry in the books is booked by the first rule (lowest priority number) whose words are in its narration. Changing a rule re-books the statement by itself." />
      {can(user, BOOKS_PERMISSION, "add") && <Card className="mb-4 px-5 py-4"><RuleForm accounts={postable} /></Card>}
      {!rules.ok ? <Notice tone="warning">{rules.message}</Notice> : (
        <Card>
          <BooksTable>
            <thead>
              <tr><th className={thR}>Priority</th><th className={th}>Rule</th><th className={th}>Direction</th><th className={th}>Words</th><th className={th}>Account</th><th className={thR}>GST</th><th className={thR}>Lines</th><th className={th} /></tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id} className={cn(!r.isActive && "opacity-55")}>
                  <td className={tdR}>{r.priority}</td>
                  <td className={td}>{r.name}{r.isSystem && <Badge tone="neutral" className="ml-2">System</Badge>}</td>
                  <td className={td}>{DIR[r.direction]}</td>
                  <td className={cn(td, "text-xs")}>{r.pattern.split("|").join(" · ")}</td>
                  <td className={td}>{r.accountCode === "EXCLUDE" ? "Excluded (not posted)" : `${r.accountCode} · ${r.accountName ?? ""}`}</td>
                  <td className={tdR}>{r.gstRate ? `${r.gstRate}%` : ""}</td>
                  <td className={tdR}>{r.lines}</td>
                  <td className={td}>{can(user, BOOKS_PERMISSION, "edit") && <RuleToggle rule={r} />}</td>
                </tr>
              ))}
            </tbody>
          </BooksTable>
        </Card>
      )}
    </>
  );
}
