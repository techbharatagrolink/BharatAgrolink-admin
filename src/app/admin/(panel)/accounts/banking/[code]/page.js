import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { BANK_STATUSES, getBankAccounts, getBankImports, getBankLines } from "@/lib/services/admin/finance-banking";
import { LinkTabs, Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/form";
import { Button, ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS, BOOKS_PERMISSION, BooksTable, InvoiceLinks, money, sourceLabel, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { listHref, Pager } from "@/components/admin/finance/purchases/purchase-parts";

export const metadata = { title: "Bank statement" };

const TAB = { all: "All", matched: "Matched", categorized: "By rule", suspense: "Suspense", excluded: "Excluded" };
const TONE = { matched: "success", categorized: "info", suspense: "warning", excluded: "neutral" };

export default async function BankStatementPage({ params, searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Bank statement" /><PermissionDenied module="Accounts" /></>);
  const { code } = await params;
  const sp = await searchParams;
  const status = BANK_STATUSES.includes(sp.status) ? sp.status : "all";
  const [accounts, result, imports] = await Promise.all([getBankAccounts(user), getBankLines(code, { ...sp, status }, user), getBankImports(code, user)]);
  const acc = accounts.ok ? (accounts.data ?? []).find((a) => a.code === code) : null;
  const d = result.ok ? result.data : null;
  const base = `${BOOKS}/banking/${code}`;
  const keep = { status, q: sp.q, from: sp.from, to: sp.to };

  return (
    <>
      <div className="mb-2 text-sm"><Link href={`${BOOKS}/banking`} className="text-brand-700 hover:underline">← Banking</Link></div>
      <PageHeader
        title={acc ? acc.name : `Account ${code}`}
        description={acc ? `Books ₹${money(acc.bookBalance)}${acc.statementBalance !== null ? ` · statement ₹${money(acc.statementBalance)}` : ""}` : undefined}
        actions={<ButtonLink href={`${BOOKS}/banking/rules`}>Rules</ButtonLink>}
      />
      <LinkTabs tabs={BANK_STATUSES.map((s) => ({ value: s, label: TAB[s], href: listHref(base, { ...keep, status: s }) }))} active={status} />
      <Card>
        <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <input type="hidden" name="status" value={status} />
          <label className="text-xs text-ink-muted">Search<Input name="q" defaultValue={sp.q ?? ""} placeholder="Narration, UTR, reference" className="mt-1 w-64" /></label>
          <label className="text-xs text-ink-muted">From<Input type="date" name="from" defaultValue={sp.from ?? ""} className="mt-1" /></label>
          <label className="text-xs text-ink-muted">To<Input type="date" name="to" defaultValue={sp.to ?? ""} className="mt-1" /></label>
          <Button type="submit" size="sm" variant="primary">Filter</Button>
          {d && <span className="ml-auto text-xs text-ink-muted">{d.total} line(s) · out ₹{money(d.debit)} · in ₹{money(d.credit)}</span>}
        </form>
        {!result.ok ? <div className="p-4"><Notice tone="warning">{result.message}</Notice></div> : (
          <>
            <BooksTable>
              <thead>
                <tr>
                  <th className={th}>Date</th><th className={th}>Narration</th><th className={thR}>Withdrawal</th><th className={thR}>Deposit</th>
                  <th className={thR}>Balance</th><th className={th}>How it is booked</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.length === 0 && <tr><td colSpan={6} className={cn(td, "py-8 text-center text-ink-muted")}>No statement lines here. Import a statement on the Banking page.</td></tr>}
                {d.rows.map((l) => (
                  <tr key={l.id}>
                    <td className={cn(td, "whitespace-nowrap")}>{formatDate(l.date)}</td>
                    <td className={cn(td, "max-w-md text-xs")}>
                      <div>{l.description}</div>
                      {l.ref && <div className="text-ink-muted">Ref {l.ref}</div>}
                    </td>
                    <td className={tdR}>{l.debit ? <Amount value={l.debit} /> : ""}</td>
                    <td className={tdR}>{l.credit ? <Amount value={l.credit} /> : ""}</td>
                    <td className={tdR}>{l.balance !== null ? <Amount value={l.balance} /> : ""}</td>
                    <td className={cn(td, "text-xs")}>
                      {l.status && <Badge tone={TONE[l.status] ?? "neutral"}>{TAB[l.status] ?? l.status}</Badge>}
                      {l.matchedJournal && (
                        <div className="mt-1"><Link href={`${BOOKS}/journals/${l.matchedJournal.id}`} className="text-brand-700 hover:underline">{l.matchedJournal.no ?? `#${l.matchedJournal.id}`}</Link> · {sourceLabel(l.matchedJournal.source)}
                          {l.matchedJournal.hasDocuments && <InvoiceLinks journal={l.matchedJournal.id} compact className="ml-2" />}</div>
                      )}
                      {l.rule && <div className="mt-1 text-ink-soft">{l.rule.name} → {l.rule.account}</div>}
                      {l.bankJournal && <div className="mt-1"><Link href={`${BOOKS}/journals/${l.bankJournal.id}`} className="text-brand-700 hover:underline">{l.bankJournal.no ?? `#${l.bankJournal.id}`}</Link></div>}
                      {l.status === "suspense" && <div className="mt-1 text-warning-ink">Add a rule for these words to book it.</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </BooksTable>
            <Pager data={d} href={(p) => listHref(base, keep, { page: p })} />
          </>
        )}
      </Card>
      {imports.ok && imports.data?.length > 0 && (
        <Card className="mt-4 px-5 py-4">
          <h3 className="mb-2 text-sm font-semibold text-ink">Imports</h3>
          <ul className="space-y-1 text-xs text-ink-soft">
            {imports.data.map((i) => (
              <li key={i.id}>{formatDateTime(i.created_at)} · {i.file_name ?? i.source} · {i.rows_total} lines, {i.rows_new} new · {i.date_from} to {i.date_to}{i.created_by_name ? ` · ${i.created_by_name}` : ""}</li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
