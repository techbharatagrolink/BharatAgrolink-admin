import Link from "next/link";
import { ChevronDown, CirclePlus, Pencil, Plus, Printer, Undo2, X, Ban, CheckCircle2 } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { getJournal, getJournalActivity, getJournalDocuments, getJournals } from "@/lib/services/admin/finance-books";
import { Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ReverseButton } from "@/components/admin/finance/books/reverse-button";
import { BOOKS, BOOKS_PERMISSION, InvoiceLinks, documentEditHref, invoiceHref, money, sourceLabel } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "Journal" };

/*
 * One journal, laid out like Zoho Books' manual journal screen: the journal list on the left; on the right the
 * number, toolbar (Edit · PDF/Print · Reverse), tabs Overview / Journals / Activity Logs and a Details / PDF switch.
 * ?from=manual keeps the left list on manual journals; ?tab= and ?view= pick the tab and the switch.
 */

const todayIst = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
const blue = "text-[#408dfb] hover:underline";
const tool = "inline-flex h-10 items-center gap-1.5 border-r border-[#ebeaf2] px-4 text-[13px] text-ink hover:bg-[#f2f3f7]";
const STATUS = { posted: ["Published", "bg-[#1f9d55]"], draft: ["Draft", "bg-[#6c718a]"], void: ["Void", "bg-[#d6475d]"] };
const LIST_STATUS = { posted: ["PUBLISHED", "text-[#1f9d55]"], draft: ["DRAFT", "text-[#6c718a]"], void: ["VOID", "text-[#d6475d]"] };
const ACT_ICON = { create: CirclePlus, edit: Pencil, approve: CheckCircle2, void: Ban, reverse: Undo2 };
const ACT_TONE = { create: "text-[#1f9d55] bg-[#e9f7ef]", edit: "text-[#408dfb] bg-[#eaf2fe]", approve: "text-[#1f9d55] bg-[#e9f7ef]", void: "text-[#d6475d] bg-[#fdecee]", reverse: "text-[#d97706] bg-[#fff4e5]" };

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-[200px_1fr] gap-4 py-1.5 text-[14px]">
      <dt className="text-[#6c718a]">{label}</dt><dd className="text-ink">{children ?? "—"}</dd>
    </div>
  );
}

function LinesTable({ j, withCodes = false }) {
  const dr = j.lines.reduce((s, l) => s + l.debit, 0);
  const cr = j.lines.reduce((s, l) => s + l.credit, 0);
  const h = "px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6c718a]";
  return (
    <>
      <table className="w-full border-collapse text-[14px]">
        <thead className="border-y border-[#ebeaf2] bg-[#f9f9fb]">
          <tr><th className={cn(h, "text-left")}>{withCodes ? "Account" : "Item"}</th><th className={cn(h, "text-left")}>Contact</th><th className={cn(h, "border-l border-[#ebeaf2] text-right")}>Debit</th><th className={cn(h, "text-right")}>Credit</th></tr>
        </thead>
        <tbody>
          {j.lines.map((l) => (
            <tr key={l.lineNo} className="border-b border-[#ebeaf2]">
              <td className="px-4 py-3">
                <Link href={`${BOOKS}/general-ledger?accountId=${l.accountId}`} className="text-ink hover:text-[#408dfb]">
                  {withCodes && <span className="mr-1 tabular-nums text-[#6c718a]">{l.accountCode}</span>}{l.accountName}
                </Link>
                {withCodes && l.description && <div className="text-xs text-ink-soft">{l.description}</div>}
              </td>
              <td className="px-4 py-3 text-[13px] text-ink-soft">{l.partyName ?? (l.partyType ? `${l.partyType} ${l.partyId ?? ""}` : "-")}</td>
              <td className="border-l border-[#ebeaf2] px-4 py-3 text-right tabular-nums">{l.debit ? l.debit.toFixed(2) : ""}</td>
              <td className="px-4 py-3 text-right tabular-nums">{l.credit ? l.credit.toFixed(2) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="ml-auto mt-4 w-full max-w-md text-[14px]">
        <div className="grid grid-cols-[1fr_110px_110px] gap-2 py-1.5 text-ink-soft"><span className="text-right">Sub Total</span><span className="text-right tabular-nums">{dr.toFixed(2)}</span><span className="text-right tabular-nums">{cr.toFixed(2)}</span></div>
        <div className="grid grid-cols-[1fr_110px_110px] gap-2 py-2 text-[17px] font-medium text-ink"><span className="text-right">Total Amount</span><span className="text-right tabular-nums">{dr.toFixed(2)}</span><span className="text-right tabular-nums">{cr.toFixed(2)}</span></div>
      </div>
    </>
  );
}

export default async function JournalPage({ params, searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Journal" /><PermissionDenied module="Books" /></>);
  const { id } = await params;
  const sp = await searchParams;
  const manual = sp.from === "manual";
  const tab = ["overview", "journals", "activity"].includes(sp.tab) ? sp.tab : "overview";
  const view = sp.view === "pdf" ? "pdf" : "details";
  const [result, list, activity] = await Promise.all([
    getJournal(id, user),
    getJournals({ source: manual ? "manual" : sp.source, page: sp.page }, user),
    tab === "activity" ? getJournalActivity(id, user) : Promise.resolve(null),
  ]);
  if (!result.ok) return (<><PageHeader title="Journal" /><Notice tone="warning">{result.message}</Notice></>);
  const j = result.data;
  const docs = j.hasDocuments ? await getJournalDocuments(j.id, user) : { ok: true, data: [] };
  const canReverse = user.role?.superAdmin && j.status === "posted" && !j.reversedById && !j.reversesId;
  const docHref = documentEditHref(j.document);
  // Edit is always on the toolbar, like Zoho; when this entry cannot be edited (reversed, a reversal, not a Super
  // Admin) the edit page says why instead of the button disappearing.
  const editHref = docHref ?? `${BOOKS}/journals/${j.id}/edit`;
  const editLabel = docHref ? `Edit ${j.document.kind}` : "Edit";
  const editNote = !user.role?.superAdmin ? "Only a Super Admin can edit" : j.reversedById ? "Reversed: edit the entry that replaced it" : j.reversesId ? "A reversal: edit the original entry" : j.status !== "posted" ? `This entry is ${j.status}` : "";
  const rows = list.ok ? list.data.items ?? [] : [];
  const listBase = manual ? `${BOOKS}/manual-journals` : `${BOOKS}/journals`;
  const keep = (extra) => {
    const q = new URLSearchParams();
    const all = { from: manual ? "manual" : undefined, source: manual ? undefined : sp.source, page: sp.page, tab: tab === "overview" ? undefined : tab, view: view === "pdf" ? "pdf" : undefined, ...extra };
    for (const [k, v] of Object.entries(all)) if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
    return q.size ? `?${q}` : "";
  };
  const [statusText, statusBg] = STATUS[j.status] ?? [j.status, "bg-[#6c718a]"];
  const tabCls = (on) => cn("border-b-2 px-1 pb-3 text-[15px]", on ? "border-[#408dfb] font-medium text-ink" : "border-transparent text-ink-soft hover:text-ink");

  return (
    <div className="-mx-3 -mt-5 flex min-h-[calc(100vh-4rem)] bg-white sm:-mx-5 lg:-mx-6">
      {/* list */}
      <aside className="hidden w-[350px] shrink-0 flex-col border-r border-[#ebeaf2] lg:flex">
        <div className="flex items-center justify-between border-b border-[#ebeaf2] px-4 py-3">
          <Link href={listBase} className="inline-flex items-center gap-1 text-[17px] font-medium text-ink">{manual ? "All Manual Journals" : "All Journals"} <ChevronDown className="size-4 text-[#408dfb]" /></Link>
          {user.role?.superAdmin && (
            <Link href={`${BOOKS}/manual-journals/new`} title="New journal" className="inline-flex size-8 items-center justify-center rounded-md bg-[#408dfb] text-white hover:bg-[#2f7ae5]"><Plus className="size-4" /></Link>
          )}
        </div>
        <ul className="flex-1 overflow-y-auto">
          {rows.map((x) => {
            const [t, tone] = LIST_STATUS[x.status] ?? [x.status, "text-[#6c718a]"];
            return (
              <li key={x.id}>
                <Link href={`${BOOKS}/journals/${x.id}${keep({ tab: undefined, view: undefined })}`} className={cn("block border-b border-[#f0f0f4] px-4 py-3 hover:bg-[#f7f9fc]", String(x.id) === String(j.id) && "bg-[#eef1f8]")}>
                  <div className="flex justify-between gap-2 text-[14px] text-ink"><span>{formatDate(x.entryDate)}</span><span className="tabular-nums">₹{money(x.total)}</span></div>
                  <div className="mt-1 flex justify-between gap-2 text-[13px]">
                    <span className="truncate text-[#6c718a]">{x.journalNo}{!manual ? ` · ${sourceLabel(x.source)}` : ""}</span>
                    <span className={cn("text-[12px] font-medium", x.reversedById ? "text-[#d97706]" : tone)}>{x.reversedById ? "REVERSED" : t}</span>
                  </div>
                </Link>
              </li>
            );
          })}
          {rows.length === 0 && <li className="px-4 py-6 text-sm text-ink-muted">No journals.</li>}
        </ul>
        {list.ok && list.data.total > list.data.limit && (
          <div className="flex justify-between border-t border-[#ebeaf2] px-4 py-2 text-xs">
            {list.data.page > 1 ? <Link href={`${BOOKS}/journals/${j.id}${keep({ page: list.data.page - 1 })}`} className={blue}>‹ Previous</Link> : <span />}
            <span className="text-ink-soft">{list.data.total} journals</span>
            {list.data.page * list.data.limit < list.data.total ? <Link href={`${BOOKS}/journals/${j.id}${keep({ page: list.data.page + 1 })}`} className={blue}>Next ›</Link> : <span />}
          </div>
        )}
      </aside>

      {/* journal */}
      <section className="min-w-0 flex-1 bg-[#f7f7fa]">
        <div className="flex items-center justify-between border-b border-[#ebeaf2] bg-white px-6 py-3">
          <h1 className="text-[20px] font-medium text-ink">{j.journalNo}</h1>
          <Link href={listBase} title="Close" className="text-[#d6475d]"><X className="size-5" /></Link>
        </div>
        <div className="flex flex-wrap items-center border-b border-[#ebeaf2] bg-white">
          <Link href={editHref} title={editNote || undefined} className={cn(tool, editNote && "text-ink-muted")}><Pencil className="size-3.5" />{editLabel}</Link>
          <details className="relative border-r border-[#ebeaf2]">
            <summary className={cn(tool, "cursor-pointer list-none border-r-0")}><Printer className="size-3.5" />PDF/Print <ChevronDown className="size-3.5" /></summary>
            <div className="absolute left-0 z-40 mt-1 w-44 rounded-md border border-line bg-white py-1 shadow-lg">
              <a href={invoiceHref({ docKey: `journal:${j.id}` })} target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">View PDF</a>
              <a href={invoiceHref({ docKey: `journal:${j.id}` }, true)} target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm hover:bg-[#408dfb] hover:text-white">Download / Print</a>
            </div>
          </details>
          {canReverse && <span className="px-2"><ReverseButton journalId={j.id} journalNo={j.journalNo} entryDate={j.entryDate} today={todayIst() < j.entryDate ? j.entryDate : todayIst()} /></span>}
        </div>

        <div className="p-6">
          {j.reversedById && <Notice tone="warning" className="mb-4">This journal was reversed by <Link className="font-semibold underline" href={`${BOOKS}/journals/${j.reversedById}`}>entry #{j.reversedById}</Link>.</Notice>}
          {j.reversesId && <Notice tone="info" className="mb-4">This journal reverses <Link className="font-semibold underline" href={`${BOOKS}/journals/${j.reversesId}`}>entry #{j.reversesId}</Link>.</Notice>}
          {j.manualEdit && !j.reversedById && (
            <Notice tone="info" className="mb-4">
              Edited by hand{j.editedFromId ? <> (replaces <Link className="font-semibold underline" href={`${BOOKS}/journals/${j.editedFromId}`}>entry #{j.editedFromId}</Link>)</> : null}. The automatic rules leave it alone; reverse it to hand it back to them.
            </Notice>
          )}

          <div className="rounded-md border border-[#ebeaf2] bg-white">
            <div className="flex items-end justify-between border-b border-[#ebeaf2] px-6 pt-5">
              <nav className="flex gap-7">
                <Link href={`${BOOKS}/journals/${j.id}${keep({ tab: undefined })}`} className={tabCls(tab === "overview")}>Overview</Link>
                <Link href={`${BOOKS}/journals/${j.id}${keep({ tab: "journals" })}`} className={tabCls(tab === "journals")}>Journals</Link>
                <Link href={`${BOOKS}/journals/${j.id}${keep({ tab: "activity" })}`} className={tabCls(tab === "activity")}>Activity Logs</Link>
              </nav>
              {tab === "overview" && (
                <div className="mb-3 flex rounded-md border border-[#e4e4ec] bg-[#f2f3f7] p-0.5 text-xs">
                  <Link href={`${BOOKS}/journals/${j.id}${keep({ view: undefined })}`} className={cn("rounded px-3 py-1", view === "details" ? "bg-white font-medium text-ink shadow-sm" : "text-ink-soft")}>Details</Link>
                  <Link href={`${BOOKS}/journals/${j.id}${keep({ view: "pdf" })}`} className={cn("rounded px-3 py-1", view === "pdf" ? "bg-white font-medium text-ink shadow-sm" : "text-ink-soft")}>PDF</Link>
                </div>
              )}
            </div>

            {tab === "overview" && view === "pdf" && (
              <iframe title={`${j.journalNo} PDF`} src={invoiceHref({ docKey: `journal:${j.id}` })} className="h-[75vh] w-full border-0" />
            )}

            {tab === "overview" && view === "details" && (
              <div className="px-6 py-6">
                <div className="mb-6 flex items-center gap-3">
                  <span className="text-[20px] font-medium text-ink">{j.journalNo}</span>
                  <span className={cn("rounded px-2 py-0.5 text-xs font-medium text-white", j.reversedById ? "bg-[#d97706]" : statusBg)}>{j.reversedById ? "Reversed" : statusText}</span>
                </div>
                <div className="grid gap-x-10 lg:grid-cols-2">
                  <dl>
                    <Row label="Journal#">{j.journalNo}</Row>
                    <Row label="Journal Date">{formatDate(j.entryDate)}</Row>
                    <Row label="Currency">INR</Row>
                    <Row label="Notes">{j.narration}</Row>
                  </dl>
                  <dl>
                    <Row label="Reference Number">{j.reference ?? j.sourceRef}</Row>
                    <Row label="Transaction Type">{j.source === "manual" ? "Journal" : sourceLabel(j.source)}</Row>
                    <Row label="Reporting Method">Accrual and Cash</Row>
                    <Row label="Created By">{j.createdBy?.name || "System"}{j.createdAt ? <span className="text-ink-soft"> · {formatDateTime(j.createdAt)}</span> : null}</Row>
                  </dl>
                </div>

                <h3 className="mb-3 mt-8 text-[17px] font-medium text-ink">Journal Details</h3>
                <LinesTable j={j} />

                {j.hasDocuments && docs.ok && docs.data.length > 0 && (
                  <div className="mt-8">
                    <h3 className="mb-2 text-[15px] font-medium text-ink">Documents</h3>
                    <ul className="divide-y divide-[#f0f0f4] rounded-md border border-[#ebeaf2] text-sm">
                      {docs.data.map((d) => (
                        <li key={d.key} className="flex items-center justify-between gap-3 px-4 py-2.5">
                          <span><span className="text-ink-soft">{d.label}</span>{d.no ? <span className="ml-2 font-medium text-ink">{d.no}</span> : null}</span>
                          <InvoiceLinks docKey={d.key} compact />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {tab === "journals" && (
              <div className="px-6 py-6">
                <div className="mb-1 text-xs text-ink-soft">Amount is displayed in your base currency <span className="ml-1 rounded bg-[#1f9d55] px-1 text-[10px] font-semibold text-white">INR</span></div>
                <h3 className="mb-3 text-[17px] font-medium text-ink">{j.source === "manual" ? "Journal" : sourceLabel(j.source)} - {formatDate(j.entryDate)}</h3>
                <LinesTable j={j} withCodes />
              </div>
            )}

            {tab === "activity" && (
              <div className="px-6 py-4">
                {!activity?.ok ? <Notice tone="warning">{activity?.message ?? "Could not load the activity log."}</Notice> : activity.data.length === 0 ? <p className="py-6 text-sm text-ink-muted">No activity recorded.</p> : (
                  <ul>
                    {activity.data.map((a, i) => {
                      const Icon = ACT_ICON[a.kind] ?? CirclePlus;
                      return (
                        <li key={i} className="grid grid-cols-[220px_40px_1fr] items-start gap-2 border-b border-[#f0f0f4] py-4 last:border-0">
                          <span className="text-[13px] text-ink-soft">{formatDateTime(a.at)}</span>
                          <span className={cn("flex size-7 items-center justify-center rounded-full", ACT_TONE[a.kind] ?? ACT_TONE.create)}><Icon className="size-3.5" /></span>
                          <div className="text-[14px] text-ink">
                            {a.text.replace(/Rs (\d)/g, "₹$1")}
                            <div className="text-[13px] text-ink-soft">by <span className="font-medium text-ink">{a.by}</span></div>
                            {a.reason && <div className="text-xs text-ink-soft">Reason: {a.reason}</div>}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
