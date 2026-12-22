import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getJournals } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/form";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS, BOOKS_PERMISSION, BooksTable, InvoiceLinks, SOURCE_LABEL, sourceLabel, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "Journals" };

const STATUS = [
  { value: "posted", label: "Posted" },
  { value: "void", label: "Void" },
  { value: "draft", label: "Draft" },
];

export default async function JournalsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Journals" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const result = await getJournals(params, user);
  const d = result.ok ? result.data : null;
  const pages = d ? Math.max(1, Math.ceil(d.total / d.limit)) : 1;
  const link = (page) => {
    const q = new URLSearchParams();
    for (const k of ["q", "status", "source", "from", "to", "accountId"]) if (params[k]) q.set(k, String(params[k]));
    if (page > 1) q.set("page", String(page));
    return `${BOOKS}/journals${q.size ? `?${q}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Journals" description="Every entry in the books: system rules plus manual journals. A wrong entry is edited (reverse + corrected entry) or reversed." />
      
      <Card>
        <form method="get" className="grid gap-2 border-b border-line px-4 py-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
          <label className="text-xs text-ink-muted lg:col-span-2">Search<Input name="q" defaultValue={params.q ?? ""} placeholder="JV no, reference, narration" className="mt-1" /></label>
          <label className="text-xs text-ink-muted">Status<Select name="status" defaultValue={params.status ?? ""} options={STATUS} placeholder="All" className="mt-1" /></label>
          <label className="text-xs text-ink-muted">Source<Select name="source" defaultValue={params.source ?? ""} options={Object.entries(SOURCE_LABEL).map(([value, label]) => ({ value, label }))} placeholder="All" className="mt-1" /></label>
          <label className="text-xs text-ink-muted">From<Input type="date" name="from" defaultValue={params.from ?? ""} className="mt-1" /></label>
          <label className="text-xs text-ink-muted">To<Input type="date" name="to" defaultValue={params.to ?? ""} className="mt-1" /></label>
          {params.accountId && <input type="hidden" name="accountId" value={params.accountId} />}
          <div className="flex gap-2 lg:col-span-6">
            <Button type="submit" size="sm" variant="primary">Filter</Button>
            <ButtonLink href={`${BOOKS}/journals`} size="sm">Clear</ButtonLink>
          </div>
        </form>
        {!result.ok ? (
          <div className="p-4"><Notice tone="warning">{result.message}</Notice></div>
        ) : d.items.length === 0 ? (
          <EmptyState title="No entries yet" description="Entries appear here when the system rules (orders, Razorpay, COD, bank, payouts) post them." />
        ) : (
          <>
            <BooksTable>
              <thead>
                <tr>
                  <th className={th}>Entry</th>
                  <th className={th}>Date</th>
                  <th className={th}>Source</th>
                  <th className={th}>Reference</th>
                  <th className={th}>Narration</th>
                  <th className={thR}>Amount (₹)</th>
                  <th className={th}>Status</th>
                  <th className={th}>Invoice</th>
                </tr>
              </thead>
              <tbody>
                {d.items.map((j) => (
                  <tr key={j.id} className={cn(j.status === "void" && "opacity-55")}>
                    <td className={td}><Link href={`${BOOKS}/journals/${j.id}`} className="text-[#408dfb] hover:underline">{j.journalNo}</Link></td>
                    <td className={cn(td, "whitespace-nowrap")}>{formatDate(j.entryDate)}</td>
                    <td className={td}>{sourceLabel(j.source)}</td>
                    <td className={cn(td, "text-xs")}>{j.reference ?? j.sourceRef ?? "—"}</td>
                    <td className={cn(td, "max-w-md text-xs text-ink-soft")}>{j.narration}</td>
                    <td className={tdR}><Amount value={j.total} /></td>
                    <td className={td}>
                      <StatusBadge status={j.status} />
                      {j.reversedById && <Badge tone="warning" className="ml-1">Reversed</Badge>}
                      {j.reversesId && <Badge tone="info" className="ml-1">Reversal</Badge>}
                    </td>
                    <td className={td}>{j.hasDocuments ? <InvoiceLinks journal={j.id} compact /> : <span className="text-ink-muted">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </BooksTable>
            <div className="flex items-center justify-between px-4 py-3 text-xs text-ink-muted">
              <span>{formatNumber(d.total)} entries · page {d.page} of {pages}</span>
              <span className="flex gap-2">
                {d.page > 1 && <ButtonLink href={link(d.page - 1)} size="xs">Previous</ButtonLink>}
                {d.page < pages && <ButtonLink href={link(d.page + 1)} size="xs">Next</ButtonLink>}
              </span>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
