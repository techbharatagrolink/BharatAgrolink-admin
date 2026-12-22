import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getRecurringProfiles } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { PURCHASES } from "@/components/admin/finance/purchases/purchase-parts";
import { RecurringActions } from "@/components/admin/finance/purchases/recurring-parts";

export const metadata = { title: "Recurring Bills / Expenses" };

const EVERY = { weekly: ["week", "weeks"], monthly: ["month", "months"], quarterly: ["quarter", "quarters"], yearly: ["year", "years"] };
const every = (p) => { const [one, many] = EVERY[p.frequency] ?? [p.frequency, p.frequency]; return p.every > 1 ? `Every ${p.every} ${many}` : `Every ${one}`; };

export default async function RecurringPage() {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Recurring Bills / Expenses" /><PermissionDenied module="Accounts" /></>);
  const result = await getRecurringProfiles(user);
  const rows = result.ok ? result.data ?? [] : [];
  const due = rows.filter((r) => r.due).length;
  const canAdd = can(user, BOOKS_PERMISSION, "add");
  const canEdit = can(user, BOOKS_PERMISSION, "edit");

  return (
    <>
      <PageHeader
        title="Recurring Bills / Expenses"
        description="Rent, salaries, subscriptions: a bill or expense that repeats. Open the bill or expense and press Make Recurring; when a profile is due, press Create to make that period's copy."
      />
      {due > 0 && <div className="mb-3"><Notice tone="warning">{due} profile{due === 1 ? " is" : "s are"} due. Press Create on {due === 1 ? "it" : "each"} to make the copy.</Notice></div>}
      <Card>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <BooksTable>
            <thead>
              <tr>
                <th className={th}>Profile</th><th className={th}>Type</th><th className={th}>Provider</th><th className={th}>Repeats</th>
                <th className={th}>Next date</th><th className={th}>Last created</th><th className={thR}>Amount</th><th className={th}>Status</th><th className={thR}></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={9} className={cn(td, "py-8 text-center text-ink-muted")}>No recurring profiles yet. Open a bill or expense and press Make Recurring.</td></tr>}
              {rows.map((p) => {
                const tpl = `${PURCHASES}/${p.kind === "bill" ? "bills" : "expenses"}/${p.templateId}`;
                const last = p.lastCreatedId ? `${PURCHASES}/${p.kind === "bill" ? "bills" : "expenses"}/${p.lastCreatedId}` : null;
                return (
                  <tr key={p.id} className={cn(!p.isActive && "opacity-60")}>
                    <td className={td}><Link href={tpl} className="text-[#408dfb] hover:underline">{p.name}</Link></td>
                    <td className={td}>{p.kind === "bill" ? "Bill" : "Expense"}</td>
                    <td className={td}>{p.vendorName ?? "—"}</td>
                    <td className={td}>{every(p)}{p.endDate ? <div className="text-xs text-ink-muted">till {formatDate(p.endDate)}</div> : null}</td>
                    <td className={cn(td, "whitespace-nowrap")}>{formatDate(p.nextDate)}</td>
                    <td className={td}>{last ? <Link href={last} className="hover:underline">{formatDate(p.lastCreatedDate)}</Link> : "—"}<div className="text-xs text-ink-muted">{p.createdCount} made</div></td>
                    <td className={tdR}><Amount value={p.amount} /></td>
                    <td className={td}>{!p.isActive ? <Badge>Stopped</Badge> : p.due ? <Badge tone="warning">Due</Badge> : <Badge tone="success">Active</Badge>}</td>
                    <td className={tdR}><RecurringActions profile={p} canAdd={canAdd} canEdit={canEdit} /></td>
                  </tr>
                );
              })}
            </tbody>
          </BooksTable>
        )}
      </Card>
    </>
  );
}
