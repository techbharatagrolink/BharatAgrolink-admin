import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { getJournal, getJournalDocuments } from "@/lib/services/admin/finance-books";
import { DescriptionList, Notice, PageHeader } from "@/components/ui/page";
import { Card, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Pencil } from "lucide-react";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ReverseButton } from "@/components/admin/finance/books/reverse-button";
import { Amount, BOOKS, BOOKS_PERMISSION, BooksTable, InvoiceLinks, documentEditHref, sourceLabel, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "Journal entry" };

const todayIst = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

export default async function JournalPage({ params }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Journal entry" /><PermissionDenied module="Books" /></>);
  const { id } = await params;
  const result = await getJournal(id, user);
  if (!result.ok) return (<><PageHeader title="Journal entry" /><Notice tone="warning">{result.message}</Notice></>);
  const j = result.data;
  const docs = j.hasDocuments ? await getJournalDocuments(j.id, user) : { ok: true, data: [] };
  const canReverse = user.role?.superAdmin && j.status === "posted" && !j.reversedById && !j.reversesId;
  const docHref = documentEditHref(j.document);
  const editHref = canReverse ? docHref ?? `${BOOKS}/journals/${j.id}/edit` : null;
  const editLabel = docHref ? `Edit ${j.document.kind}` : "Edit";
  const dr = j.lines.reduce((s, l) => s + l.debit, 0);
  const cr = j.lines.reduce((s, l) => s + l.credit, 0);

  return (
    <>
      <PageHeader
        title={j.journalNo}
        description={j.narration}
        meta={<StatusBadge status={j.status} />}
        actions={
          <>
            <ButtonLink href={`${BOOKS}/journals`}>All entries</ButtonLink>
            {editHref && <ButtonLink href={editHref}><Pencil className="size-4" aria-hidden /> {editLabel}</ButtonLink>}
            {canReverse && <ReverseButton journalId={j.id} journalNo={j.journalNo} entryDate={j.entryDate} today={todayIst() < j.entryDate ? j.entryDate : todayIst()} />}
          </>
        }
      />
      
      {j.reversedById && (
        <Notice tone="warning" className="mb-4">This entry was reversed by <Link className="font-semibold underline" href={`${BOOKS}/journals/${j.reversedById}`}>entry #{j.reversedById}</Link>.</Notice>
      )}
      {j.manualEdit && !j.reversedById && (
        <Notice tone="info" className="mb-4">
          Edited by hand{j.editedFromId ? <> (replaces <Link className="font-semibold underline" href={`${BOOKS}/journals/${j.editedFromId}`}>entry #{j.editedFromId}</Link>)</> : null}.
          The automatic rules leave this item alone; reverse this entry to hand it back to them.
        </Notice>
      )}
      {j.reversesId && (
        <Notice tone="info" className="mb-4">This entry reverses <Link className="font-semibold underline" href={`${BOOKS}/journals/${j.reversesId}`}>entry #{j.reversesId}</Link>.</Notice>
      )}
      <Card className="mb-4">
        <div className="p-4">
          <DescriptionList
            columns={3}
            items={[
              { label: "Date", value: formatDate(j.entryDate) },
              { label: "Source", value: sourceLabel(j.source) },
              { label: "Source id", value: j.sourceRef ?? "—" },
              { label: "Reference", value: j.reference ?? "—" },
              { label: "Created by", value: `${j.createdBy?.name || "System"} · ${formatDateTime(j.createdAt)}` },
              { label: "Posted", value: j.postedAt ? formatDateTime(j.postedAt) : "—" },
              ...(j.voidReason ? [{ label: "Void reason", value: j.voidReason }] : []),
            ]}
          />
        </div>
      </Card>
      {j.hasDocuments && (
        <Card className="mb-4">
          <CardHeader title="Invoices" />
          {!docs.ok ? (
            <div className="px-4 pb-4"><Notice tone="warning">{docs.message}</Notice></div>
          ) : docs.data.length === 0 ? (
            <p className="px-4 pb-4 text-sm text-ink-muted">No invoice found for this entry.</p>
          ) : (
            <BooksTable>
              <thead>
                <tr>
                  <th className={th}>Invoice</th>
                  <th className={th}>Number</th>
                  <th className={th}></th>
                </tr>
              </thead>
              <tbody>
                {docs.data.map((d) => (
                  <tr key={d.key}>
                    <td className={td}>{d.label}</td>
                    <td className={cn(td, "font-medium")}>{d.no}</td>
                    <td className={td}><InvoiceLinks docKey={d.key} /></td>
                  </tr>
                ))}
              </tbody>
            </BooksTable>
          )}
        </Card>
      )}
      <Card>
        <CardHeader title="Lines" />
        <BooksTable>
          <thead>
            <tr>
              <th className={th}>#</th>
              <th className={th}>Account</th>
              <th className={th}>Description</th>
              <th className={th}>Party / reference</th>
              <th className={thR}>Debit (₹)</th>
              <th className={thR}>Credit (₹)</th>
            </tr>
          </thead>
          <tbody>
            {j.lines.map((l) => (
              <tr key={l.lineNo}>
                <td className={cn(td, "text-ink-muted")}>{l.lineNo}</td>
                <td className={td}>
                  <Link href={`${BOOKS}/general-ledger?accountId=${l.accountId}`} className="hover:text-[#408dfb] hover:underline">
                    <span className="tabular text-ink-muted">{l.accountCode}</span> {l.accountName}
                  </Link>
                </td>
                <td className={cn(td, "text-xs text-ink-soft")}>{l.description || "—"}</td>
                <td className={cn(td, "text-xs text-ink-soft")}>
                  {[l.partyType && `${l.partyType} ${l.partyId ?? ""}`.trim(), l.refType && `${l.refType} ${l.refId ?? ""}`.trim()].filter(Boolean).join(" · ") || "—"}
                </td>
                <td className={tdR}><Amount value={l.debit} /></td>
                <td className={tdR}><Amount value={l.credit} /></td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td className={td} colSpan={4}>Total</td>
              <td className={tdR}><Amount value={dr} /></td>
              <td className={tdR}><Amount value={cr} /></td>
            </tr>
          </tbody>
        </BooksTable>
      </Card>
    </>
  );
}
