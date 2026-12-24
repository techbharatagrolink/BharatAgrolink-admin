import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight, FileText, Landmark, Search, Settings, X } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getAttachments, getBankAccounts, getBankImports, getBankLines, getLineCandidates, getManualMeta } from "@/lib/services/admin/finance-banking";
import { getCustomers } from "@/lib/services/admin/finance-sales";
import { getPurchaseMeta, getVendors } from "@/lib/services/admin/finance-purchases";
import { Notice, PageHeader } from "@/components/ui/page";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS, BOOKS_PERMISSION, InvoiceLinks, money, sourceLabel } from "@/components/admin/finance/books/books-parts";
import { listHref } from "@/components/admin/finance/purchases/purchase-parts";
import { AddTransactionMenu } from "@/components/admin/finance/banking/banking-forms";
import { UnmatchButton } from "@/components/admin/finance/banking/banking-tools";
import { HandDonePanel, LineActionPanel } from "@/components/admin/finance/banking/line-panel";

export const metadata = { title: "Bank account" };

/*
 * One bank account, laid out like Zoho Books' banking screen: header + actions, "Amount in Books" card, three tabs
 * (Dashboard / Uncategorized Transactions / All Transactions), All · Recognized pills, Statement Details table and a
 * side panel for the clicked line. Booking stays automatic (match -> rule -> Bank Suspense): "Uncategorized" are the
 * lines still in Bank Suspense, "Recognized" the lines a rule booked.
 */

const STATUS_TEXT = { matched: "Matched", categorized: "Categorized", suspense: "Uncategorized", excluded: "Excluded" };
const STATUS_TONE = { matched: "text-[#1f9d55]", categorized: "text-[#408dfb]", suspense: "text-[#d97706]", excluded: "text-[#6c718a]" };
const ALL_FILTERS = [
  { value: "all", label: "All Transactions" }, { value: "matched", label: "Matched" }, { value: "categorized", label: "Categorized by rule" },
  { value: "suspense", label: "Uncategorized" }, { value: "excluded", label: "Excluded" },
];
const PER_PAGE = [25, 50, 100, 200];

const rs = (v) => `₹${money(v) === "—" ? "0.00" : money(v)}`;
const zth = "px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6c718a] whitespace-nowrap";
const ztd = "px-4 py-3 align-top";
const blue = "text-[#408dfb] hover:underline";
const menu = "absolute z-40 mt-1 rounded-md border border-line bg-white py-1 shadow-lg";
const menuItem = "block px-4 py-2 text-sm text-ink hover:bg-[#408dfb] hover:text-white";

/** Last 4 digits of the account number, read from an imported statement's file name (Acct_Statement_XXXXXXXX1879_…). */
function maskedNumber(imports) {
  for (const i of imports ?? []) {
    const m = String(i.file_name ?? "").match(/X{2,}(\d{4})/i);
    if (m) return `xxxx${m[1]}`;
  }
  return null;
}

function StatementDetails({ l }) {
  const label = "text-[#6c718a]";
  return (
    <div className="space-y-0.5 text-[12px] leading-5 text-ink">
      <div><span className={label}>Reference#: </span>{l.ref || "—"}</div>
      <div><span className="text-[#408dfb]">Description: </span>{l.description}</div>
      {l.rule && <div><span className={label}>Category: </span>{l.rule.accountName ?? l.rule.account} <span className={label}>({l.rule.name})</span></div>}
      {l.matchedJournal && <div><span className={label}>Matched with: </span>{l.matchedJournal.no ?? `#${l.matchedJournal.id}`} · {sourceLabel(l.matchedJournal.source)}</div>}
    </div>
  );
}

function SidePanel({ l, closeHref, canEdit, action, attachments }) {
  const row = "grid grid-cols-[130px_1fr] gap-3 border-b border-[#f0f0f4] py-2 text-sm";
  const k = "text-[#6c718a]";
  return (
    <>
      <Link href={closeHref} scroll={false} aria-label="Close" className="fixed inset-0 z-40 bg-black/20" />
      <aside className={cn("fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-white shadow-2xl", action ? "max-w-2xl" : "max-w-md")}>
        {action ? (
          <>
            <div className="border-b border-line bg-[#f9f9fb] px-5 py-3 text-[12px] leading-5 text-ink">
              <div className="flex justify-between gap-3"><span className="text-[#6c718a]">{formatDate(l.date)}</span><span className="font-semibold">{l.debit ? `Withdrawal ${rs(l.debit)}` : `Deposit ${rs(l.credit)}`}</span></div>
              <div className="break-words"><span className="text-[#6c718a]">Reference#: </span>{l.ref || "—"} <span className="text-[#408dfb]">· </span>{l.description}</div>
              {l.rule && <div className="text-[#6c718a]">Now: {l.rule.accountName ?? l.rule.account} by rule “{l.rule.name}”</div>}
            </div>
            <div className="min-h-0 flex-1">{action}</div>
          </>
        ) : (<>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <div className="text-xs text-[#6c718a]">{formatDate(l.date)}</div>
            <div className="text-lg font-semibold text-ink">{l.debit ? `Withdrawal ${rs(l.debit)}` : `Deposit ${rs(l.credit)}`}</div>
          </div>
          <Link href={closeHref} scroll={false} className="text-[#d6475d]" aria-label="Close"><X className="size-5" /></Link>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-3">
          <div className={row}><span className={k}>Status</span><span className={cn("font-medium", STATUS_TONE[l.status])}>{STATUS_TEXT[l.status] ?? "Not run yet"}</span></div>
          <div className={row}><span className={k}>Reference#</span><span className="break-all">{l.ref || "—"}</span></div>
          <div className={row}><span className={k}>Description</span><span className="break-words">{l.description}</span></div>
          {l.balance !== null && <div className={row}><span className={k}>Closing balance</span><span className="tabular-nums">{rs(l.balance)}</span></div>}
          {l.matchedJournal && (
            <div className={row}><span className={k}>Matched entry</span>
              <span>
                <Link href={`${BOOKS}/journals/${l.matchedJournal.id}`} className={blue}>{l.matchedJournal.no ?? `#${l.matchedJournal.id}`}</Link> · {sourceLabel(l.matchedJournal.source)}
                {l.matchedJournal.narration && <span className="mt-1 block text-xs text-ink-soft">{l.matchedJournal.narration}</span>}
                {l.matchedJournal.hasDocuments && <InvoiceLinks journal={l.matchedJournal.id} compact className="mt-1" />}
                {canEdit && l.status === "matched" && <span className="mt-2 block"><UnmatchButton id={l.id} /></span>}
              </span>
            </div>
          )}
          {l.rule && <div className={row}><span className={k}>Categorized as</span><span>{l.rule.accountName ?? l.rule.account} <span className="text-xs text-ink-soft">by rule “{l.rule.name}”</span></span></div>}
          {l.bankJournal && <div className={row}><span className={k}>Bank entry</span><Link href={`${BOOKS}/journals/${l.bankJournal.id}`} className={blue}>{l.bankJournal.no ?? `#${l.bankJournal.id}`}</Link></div>}
          {l.note && <div className={row}><span className={k}>Note</span><span className="text-xs text-ink-soft">{l.note}</span></div>}
          {l.manual && <div className="mt-4"><HandDonePanel line={l} closeHref={closeHref} canEdit={canEdit} attachments={attachments ?? []} /></div>}
          {l.status === "suspense" && !l.manual && (
            <div className="mt-4 rounded-md border border-[#fde7c2] bg-[#fff8ec] px-4 py-3 text-sm text-[#8a5300]">
              No entry in the books and no rule explains this line, so it sits in Bank Suspense.
              <Link href={`${BOOKS}/banking/rules`} className={cn(blue, "mt-2 block font-medium")}>Categorize with a rule →</Link>
            </div>
          )}
        </div>
        </>)}
      </aside>
    </>
  );
}

function Dashboard({ acc, importList }) {
  const diff = acc && acc.statementBalance !== null ? Math.round((acc.bookBalance - acc.statementBalance) * 100) / 100 : null;
  const facts = [
    ["Amount in Books", acc ? rs(acc.bookBalance) : "—"],
    ["Amount in Bank", acc && acc.statementBalance !== null ? rs(acc.statementBalance) : "No statement yet"],
    ["Difference", diff === null ? "—" : rs(diff)],
    ["Statement up to", acc?.lastStatementDate ? formatDate(acc.lastStatementDate) : "—"],
    ["Matched to entries", acc?.matched ?? 0],
    ["Categorized by rule", acc?.categorized ?? 0],
    ["Uncategorized (Bank Suspense)", acc?.suspense ?? 0],
    ["Excluded", acc?.excluded ?? 0],
  ];
  return (
    <div className="grid gap-6 px-6 py-6 lg:grid-cols-2">
      <div className="rounded-md border border-[#e4e4ec]">
        <div className="border-b border-[#e4e4ec] px-5 py-3 text-sm font-semibold text-ink">Account Summary</div>
        <dl className="divide-y divide-[#f0f0f4] text-sm">
          {facts.map(([key, v]) => (
            <div key={key} className="flex justify-between px-5 py-2.5"><dt className="text-ink-soft">{key}</dt><dd className="tabular-nums text-ink">{v}</dd></div>
          ))}
        </dl>
      </div>
      <div id="statements" className="rounded-md border border-[#e4e4ec]">
        <div className="border-b border-[#e4e4ec] px-5 py-3 text-sm font-semibold text-ink">Bank Statements</div>
        {importList.length === 0 ? <p className="px-5 py-6 text-sm text-ink-muted">No statement imported yet. Use Add Transaction → Import Statement.</p> : (
          <ul className="divide-y divide-[#f0f0f4] text-sm">
            {importList.map((i) => (
              <li key={i.id} className="px-5 py-2.5">
                <div className="text-ink">{i.file_name ?? i.source}</div>
                <div className="text-xs text-ink-soft">{formatDate(i.date_from)} – {formatDate(i.date_to)} · {i.rows_total} lines, {i.rows_new} new · imported {formatDateTime(i.created_at)}{i.created_by_name ? ` by ${i.created_by_name}` : ""}</div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default async function BankAccountPage({ params, searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Bank account" /><PermissionDenied module="Accounts" /></>);
  const { code } = await params;
  const sp = await searchParams;
  const tab = ["dashboard", "uncategorized", "all"].includes(sp.tab) ? sp.tab : "uncategorized";
  const pill = ["recognized", "excluded"].includes(sp.pill) ? sp.pill : "all";
  const filter = ALL_FILTERS.some((f) => f.value === sp.status) ? sp.status : "all";
  const status = tab === "all" ? filter : ({ all: "suspense", recognized: "categorized", excluded: "excluded" })[pill];
  const limit = PER_PAGE.includes(Number(sp.limit)) ? Number(sp.limit) : 200;

  const [accounts, result, imports] = await Promise.all([
    getBankAccounts(user),
    tab === "dashboard" ? Promise.resolve(null) : getBankLines(code, { ...sp, status, limit: String(limit) }, user),
    getBankImports(code, user),
  ]);
  const list = accounts.ok ? accounts.data ?? [] : [];
  const banks = list.filter((a) => a.lines > 0 || a.code === "1101");
  const acc = list.find((a) => a.code === code) ?? null;
  const d = result?.ok ? result.data : null;
  const importList = imports.ok ? imports.data ?? [] : [];
  const number = maskedNumber(importList);
  const base = `${BOOKS}/banking/${code}`;
  const searching = Boolean(sp.q || sp.from || sp.to || sp.search);
  const keep = {
    tab: tab === "uncategorized" ? undefined : tab, pill: tab === "uncategorized" && pill !== "all" ? pill : undefined,
    status: tab === "all" && filter !== "all" ? filter : undefined, q: sp.q, from: sp.from, to: sp.to,
    search: searching ? "1" : undefined, limit: limit === 200 ? undefined : limit,
  };
  const href = (extra) => listHref(base, keep, extra);
  const at = d && d.page > 1 ? d.page : undefined;
  const panelLine = d && sp.line ? d.rows.find((l) => String(l.id) === String(sp.line)) : null;
  const canEditLines = can(user, BOOKS_PERMISSION, "edit");
  const freeLine = panelLine && canEditLines && !panelLine.manual && panelLine.status !== "matched" ? { ...panelLine, accountCode: code } : null;
  const [meta, pmeta, vendors, cands, customers] = freeLine
    ? await Promise.all([getManualMeta(user), getPurchaseMeta(user), getVendors({}, user), getLineCandidates(freeLine.id, sp.mq, user), getCustomers({}, user)])
    : [null, null, null, null, null];
  const files = panelLine?.manual ? await getAttachments("bank_line", panelLine.id, user) : null;
  const ptab = ["match", "categorize"].includes(sp.ptab) ? sp.ptab : (cands?.ok && cands.data.best.length ? "match" : "categorize");
  const first = d && d.total ? (d.page - 1) * d.limit + 1 : 0;
  const lastRow = d ? Math.min(d.page * d.limit, d.total) : 0;
  const lastPage = d ? Math.max(1, Math.ceil(d.total / d.limit)) : 1;
  const tabCls = (on) => cn("block", on ? "relative z-10 -mb-px rounded-t-md border border-[#e4e4ec] border-b-white bg-white" : "hover:bg-[#eef0f5]");
  const pillCls = (on) => cn("rounded-full px-3 py-1 text-xs font-medium", on ? "bg-[#408dfb] text-white" : "border border-[#e4e4ec] text-ink hover:bg-[#f2f3f7]");

  return (
    <div className="-mx-3 -mt-5 min-h-[calc(100vh-4rem)] bg-white sm:-mx-5 lg:-mx-6">
      {/* header */}
      <div className="flex flex-wrap items-start justify-between gap-3 px-6 pt-5 pb-4">
        <div>
          <details className="relative">
            <summary className="flex cursor-pointer list-none items-center gap-1 text-xl text-ink">
              {acc ? acc.name : `Account ${code}`} <ChevronDown className="size-4 text-[#408dfb]" />
            </summary>
            <div className={cn(menu, "left-0 w-72")}>
              {banks.map((a) => (
                <Link key={a.code} href={`${BOOKS}/banking/${a.code}`} className={cn(menuItem, a.code === code && "font-semibold")}>
                  {a.name}<span className="block text-xs opacity-70">{rs(a.bookBalance)}</span>
                </Link>
              ))}
            </div>
          </details>
          <div className="mt-1 text-[13px] text-ink-soft">Account Number: {number ?? code}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`${listHref(base, { tab: "dashboard" })}#statements`} className={cn(blue, "mr-1 inline-flex items-center gap-1 text-sm")}><FileText className="size-4" />Bank Statements</Link>
          <Link href={`${BOOKS}/banking/${code}/reconcile`} className="inline-flex h-9 items-center rounded-md border border-[#e4e4ec] px-3 text-sm text-ink hover:bg-[#f2f3f7]">Reconcile</Link>
          <Link href={`${BOOKS}/banking/rules`} className="inline-flex h-9 items-center rounded-md bg-[#408dfb] px-3 text-sm font-medium text-white hover:bg-[#2f7ae5]">Quick Categorize</Link>
          <AddTransactionMenu accounts={list} accountCode={code} canAdd={can(user, BOOKS_PERMISSION, "add")} canEdit={can(user, BOOKS_PERMISSION, "edit")} />
          <Link href={`${BOOKS}/banking/rules`} title="Bank rules" className="inline-flex size-9 items-center justify-center rounded-md border border-line text-ink-soft hover:bg-[#f2f3f7]"><Settings className="size-4" /></Link>
          <Link href={`${BOOKS}/banking`} title="Close" className="inline-flex size-9 items-center justify-center text-[#d6475d]"><X className="size-5" /></Link>
        </div>
      </div>

      {/* amount card */}
      <div className="flex flex-wrap gap-4 border-t border-[#ebeaf2] px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-md border border-[#e4e4ec] text-[#408dfb]"><Landmark className="size-5" /></span>
          <div>
            <div className="text-xs text-ink-soft">Amount in Books</div>
            <div className="text-lg tabular-nums text-ink">{acc ? rs(acc.bookBalance) : "—"}</div>
          </div>
        </div>
        {acc && acc.statementBalance !== null && (
          <div className="ml-6 border-l border-[#ebeaf2] pl-6">
            <div className="text-xs text-ink-soft">Amount in Bank{acc.lastStatementDate ? ` (as of ${formatDate(acc.lastStatementDate)})` : ""}</div>
            <div className="text-lg tabular-nums text-ink">{rs(acc.statementBalance)}</div>
          </div>
        )}
      </div>

      {/* tabs */}
      <div className="flex flex-wrap items-end justify-between border-y border-[#e4e4ec] bg-[#f7f7fa] px-6 pt-2">
        <div className="flex items-end">
          <Link href={listHref(base, { tab: "dashboard" })} className={cn(tabCls(tab === "dashboard"), "px-5 py-3")}>
            <div className="text-[15px] text-ink">Dashboard</div><div className="text-xs text-ink-soft">Account Summary</div>
          </Link>
          <Link href={base} className={cn(tabCls(tab === "uncategorized"), "px-5 py-3")}>
            <div className="text-[15px] text-ink"><span className="text-[#d6475d]">{acc?.suspense ?? 0}</span> Uncategorized Transactions</div>
            <div className="text-xs text-ink-soft">From Bank Statements</div>
          </Link>
          <div className={cn(tabCls(tab === "all"), "flex items-stretch")}>
            <Link href={listHref(base, { tab: "all" })} className="block px-5 py-3">
              <div className="text-[15px] text-ink">{tab === "all" && filter !== "all" ? ALL_FILTERS.find((f) => f.value === filter).label : "All Transactions"}</div>
              <div className="text-xs text-ink-soft">In Books</div>
            </Link>
            <details className="relative border-l border-[#e4e4ec]">
              <summary className="flex h-full cursor-pointer list-none items-center px-3"><ChevronDown className="size-4 text-ink" /></summary>
              <div className={cn(menu, "right-0 w-52")}>
                {ALL_FILTERS.map((f) => (
                  <Link key={f.value} href={listHref(base, { tab: "all", status: f.value === "all" ? undefined : f.value })} className={menuItem}>{f.label}</Link>
                ))}
              </div>
            </details>
          </div>
        </div>
        <div className="pb-3 text-[13px] italic text-ink-soft">{acc ? `${acc.lines} statement lines · ${acc.matched} matched · ${acc.categorized} by rule` : ""}</div>
      </div>

      {tab === "dashboard" ? <Dashboard acc={acc} importList={importList} /> : (
        <>
          {/* pills */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3">
            {tab === "uncategorized" ? (
              <div className="flex gap-2">
                <Link href={base} className={pillCls(pill === "all")}>All ({acc?.suspense ?? 0})</Link>
                <Link href={listHref(base, { pill: "recognized" })} className={pillCls(pill === "recognized")}>Recognized ({acc?.categorized ?? 0})</Link>
                {pill === "excluded" && <span className={pillCls(true)}>Excluded ({acc?.excluded ?? 0})</span>}
              </div>
            ) : <div className="text-xs text-ink-soft">{d ? `Deposits ${rs(d.credit)} · Withdrawals ${rs(d.debit)}` : ""}</div>}
            {tab === "uncategorized" && (
              <Link href={pill === "excluded" ? base : listHref(base, { pill: "excluded" })} className={cn(blue, "text-sm")}>{pill === "excluded" ? "Back to Uncategorized" : "Excluded"}</Link>
            )}
          </div>

          {searching && (
            <form method="get" className="flex flex-wrap items-end gap-2 border-t border-[#ebeaf2] bg-[#fbfbfd] px-6 py-3">
              {Object.entries({ tab: keep.tab, pill: keep.pill, status: keep.status, limit: keep.limit, search: "1" }).filter(([, v]) => v).map(([key, v]) => <input key={key} type="hidden" name={key} value={v} />)}
              <label className="text-xs text-ink-muted">Search<Input name="q" defaultValue={sp.q ?? ""} placeholder="Description or reference" className="mt-1 w-64" /></label>
              <label className="text-xs text-ink-muted">From<Input type="date" name="from" defaultValue={sp.from ?? ""} className="mt-1" /></label>
              <label className="text-xs text-ink-muted">To<Input type="date" name="to" defaultValue={sp.to ?? ""} className="mt-1" /></label>
              <Button type="submit" size="sm" variant="primary">Search</Button>
              <Link href={href({ q: undefined, from: undefined, to: undefined, search: undefined })} className={cn(blue, "pb-2 text-sm")}>Cancel</Link>
            </form>
          )}

          {!result?.ok ? <div className="px-6 py-4"><Notice tone="warning">{result?.message ?? "Could not load the statement."}</Notice></div> : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead className="border-y border-[#ebeaf2] bg-[#f9f9fb]">
                    <tr>
                      <th className={cn(zth, "w-14 text-right")}>#</th>
                      <th className={cn(zth, "w-36")}>Date</th>
                      <th className={zth}>Statement Details</th>
                      {tab === "all" && <th className={zth}>Status</th>}
                      <th className={cn(zth, "text-right")}>Deposits</th>
                      <th className={cn(zth, "text-right")}>Withdrawals</th>
                      <th className={cn(zth, "w-12 text-right")}>
                        <Link href={searching ? href({ q: undefined, from: undefined, to: undefined, search: undefined }) : href({ search: "1" })} title="Search" className="inline-flex text-[#6c718a] hover:text-[#408dfb]"><Search className="size-3.5" /></Link>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.rows.length === 0 && (
                      <tr><td colSpan={tab === "all" ? 7 : 6} className="px-4 py-12 text-center text-sm text-ink-muted">
                        {tab === "uncategorized" && pill === "all" ? "Every bank line is explained. Nothing is uncategorized." : "No transactions here."}
                      </td></tr>
                    )}
                    {d.rows.map((l, i) => {
                      const open = href({ page: at, line: l.id });
                      return (
                        <tr key={l.id} className={cn("border-b border-[#f0f0f4] hover:bg-[#f7f9fc]", String(sp.line) === String(l.id) && "bg-[#eef5ff]")}>
                          <td className={cn(ztd, "text-right tabular-nums text-[13px] text-[#6c718a]")}>{first + i}</td>
                          <td className={cn(ztd, "whitespace-nowrap text-[14px]")}><Link href={open} scroll={false} className="text-ink hover:text-[#408dfb]">{formatDate(l.date)}</Link></td>
                          <td className={ztd}><Link href={open} scroll={false} className="block"><StatementDetails l={l} /></Link></td>
                          {tab === "all" && <td className={cn(ztd, "whitespace-nowrap text-[13px] font-medium", STATUS_TONE[l.status])}>{STATUS_TEXT[l.status] ?? "—"}</td>}
                          <td className={cn(ztd, "text-right tabular-nums text-[14px]")}>{l.credit ? rs(l.credit) : ""}</td>
                          <td className={cn(ztd, "text-right tabular-nums text-[14px]")}>{l.debit ? rs(l.debit) : ""}</td>
                          <td className={ztd} />
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ebeaf2] px-6 py-3 text-sm">
                <div className="text-ink">Total Count: <span className="font-medium">{d.total}</span></div>
                <div className="flex items-center rounded-md border border-[#e4e4ec]">
                  <details className="relative border-r border-[#e4e4ec]">
                    <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-1.5 text-ink"><Settings className="size-3.5 text-ink-soft" />{d.limit} per page</summary>
                    <div className={cn(menu, "bottom-full left-0 mb-1 w-36")}>
                      {PER_PAGE.map((n) => <Link key={n} href={href({ limit: n === 200 ? undefined : n, page: undefined })} className={menuItem}>{n} per page</Link>)}
                    </div>
                  </details>
                  {d.page > 1 ? <Link href={href({ page: d.page - 1 > 1 ? d.page - 1 : undefined })} className="px-2 py-1.5 text-[#408dfb]" aria-label="Previous page"><ChevronLeft className="size-4" /></Link> : <span className="px-2 py-1.5 text-[#c5c7d4]"><ChevronLeft className="size-4" /></span>}
                  <span className="px-1 tabular-nums">{first} - {lastRow}</span>
                  {d.page < lastPage ? <Link href={href({ page: d.page + 1 })} className="px-2 py-1.5 text-[#408dfb]" aria-label="Next page"><ChevronRight className="size-4" /></Link> : <span className="px-2 py-1.5 text-[#c5c7d4]"><ChevronRight className="size-4" /></span>}
                </div>
              </div>
            </>
          )}
        </>
      )}

      {panelLine && (
        <SidePanel l={panelLine} closeHref={href({ page: at })} canEdit={canEditLines} attachments={files?.ok ? files.data : []}
          action={freeLine && meta?.ok ? (
            <LineActionPanel line={freeLine} tab={ptab} kinds={meta.data.kinds} accounts={meta.data.accounts} purchaseMeta={pmeta?.ok ? pmeta.data : null}
              vendors={vendors?.ok ? vendors.data : []} customers={customers?.ok ? customers.data : []} candidates={cands?.ok ? cands.data : null} mq={sp.mq}
              hrefs={{ match: href({ page: at, line: freeLine.id, ptab: "match" }), categorize: href({ page: at, line: freeLine.id, ptab: "categorize" }), search: href({ page: at, line: freeLine.id, ptab: "match", mq: "__Q__" }) }} closeHref={href({ page: at })} />
          ) : null} />
      )}
    </div>
  );
}
