import Link from "next/link";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS, td, tdR } from "@/components/admin/finance/books/books-parts";

/* Shared parts of Accounts > Reports (Zoho-style statements). Server components only. */

export const REPORTS = `${BOOKS}/reports`;

const iso = (d) => d.toISOString().slice(0, 10);
const fyStartYear = (d) => (d.getUTCMonth() >= 3 ? d.getUTCFullYear() : d.getUTCFullYear() - 1);

/** Quick ranges like Zoho's date dropdown, computed on the server (UTC dates). */
export function presets(today = new Date()) {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  const fy = fyStartYear(today);
  const q0 = Math.floor(((m + 9) % 12) / 3); // quarter of the Indian FY, 0 = Apr-Jun
  const qStartMonth = 3 + q0 * 3;
  const qStart = new Date(Date.UTC(fy + Math.floor(qStartMonth / 12), qStartMonth % 12, 1));
  return [
    { key: "this_month", label: "This Month", from: iso(new Date(Date.UTC(y, m, 1))), to: iso(new Date(Date.UTC(y, m + 1, 0))) },
    { key: "last_month", label: "Last Month", from: iso(new Date(Date.UTC(y, m - 1, 1))), to: iso(new Date(Date.UTC(y, m, 0))) },
    { key: "this_quarter", label: "This Quarter", from: iso(qStart), to: iso(new Date(Date.UTC(qStart.getUTCFullYear(), qStart.getUTCMonth() + 3, 0))) },
    { key: "this_fy", label: "This Financial Year", from: `${fy}-04-01`, to: `${fy + 1}-03-31` },
    { key: "last_fy", label: "Last Financial Year", from: `${fy - 1}-04-01`, to: `${fy}-03-31` },
  ];
}

/** From / To form with quick ranges. `extra` = other query values the quick-range links keep (the form's own fields are in children). */
export function PeriodForm({ path, params, extra = {}, children, searchable = false }) {
  const keep = (over) => new URLSearchParams(Object.entries({ ...extra, ...(searchable && params.q ? { q: params.q } : {}), ...over }).filter(([, v]) => v)).toString();
  return (
    <div className="border-b border-line px-4 py-3">
      <form method="get" className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-ink-muted">From<Input type="date" name="from" defaultValue={params.from ?? ""} className="mt-1 w-40" /></label>
        <label className="text-xs text-ink-muted">To<Input type="date" name="to" defaultValue={params.to ?? ""} className="mt-1 w-40" /></label>
        {children}
        {searchable && (
          <label className="text-xs text-ink-muted">Search
            <Input name="q" defaultValue={params.q ?? ""} placeholder="Journal#, order, seller, notes, amount" className="mt-1 w-72" />
          </label>
        )}
        <Button type="submit" size="sm">Run Report</Button>
        {searchable && params.q && <Link href={`${path}?${keep({ q: "" })}`} className="pb-2 text-xs text-[#408dfb] hover:underline">Clear search</Link>}
      </form>
      <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
        {presets().map((p) => (
          <Link key={p.key} href={`${path}?${keep({ from: p.from, to: p.to })}`}
            className={cn("rounded-full border border-line px-2.5 py-0.5 text-ink-soft hover:border-brand-500 hover:text-brand-700",
              params.from === p.from && params.to === p.to && "border-brand-500 bg-brand-50 text-brand-700")}>
            {p.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Zoho report heading: company (grey), report name, period, basis. */
export function ReportTitle({ title, from, to, asOf, basis = "Accrual" }) {
  return (
    <div className="px-4 pt-7 pb-5 text-center">
      <p className="text-[13px] text-[#6c718a]">Agrolink Manufacturing Pvt. Ltd.</p>
      <h2 className="mt-1 text-xl font-normal text-[#21263c]">{title}</h2>
      <p className="mt-1 text-[13px] text-[#21263c]">
        {asOf ? <><span className="text-[#6c718a]">As of </span>{formatDate(asOf)}</> : <><span className="text-[#6c718a]">From </span>{formatDate(from)}<span className="text-[#6c718a]"> To </span>{formatDate(to)}</>}
      </p>
      {basis && <p className="mt-3 text-[13px]"><span className="text-[#6c718a]">Basis : </span>{basis}</p>}
    </div>
  );
}

const glHref = (accountId, from, to) => `${BOOKS}/general-ledger?accountId=${accountId}${from ? `&from=${from}` : ""}${to ? `&to=${to}` : ""}`;

/* Zoho report rows: no row lines inside a section, bold headings, indented accounts with blue name + amount,
   "Total for ..." rows bold. */
const rTd = "px-3 py-2 align-top";
const rTdR = cn(rTd, "text-right tabular-nums");

/** Rows of one head (Income, Assets ...): sub-groups with their accounts and totals. */
export function HeadRows({ head, title, from, to }) {
  if (!head) return null;
  return (
    <>
      <tr><td className={cn(rTd, "pt-4 text-[14px] font-semibold")} colSpan={2}>{title ?? head.name}</td></tr>
      {head.groups.length === 0 && <tr><td className={cn(rTd, "pl-8 text-[#6c718a]")} colSpan={2}>No balances</td></tr>}
      {head.groups.map((g) => (
        <GroupRows key={g.code} group={g} single={head.groups.length === 1 && g.code === head.code} from={from} to={to} />
      ))}
      <tr className="border-b border-[#ebeaf2] font-semibold"><td className={rTd}>Total for {title ?? head.name}</td><td className={rTdR}><Amount value={head.total} /></td></tr>
    </>
  );
}

function GroupRows({ group, single, from, to }) {
  return (
    <>
      {!single && <tr><td className={cn(rTd, "pl-8 font-semibold")} colSpan={2}>{group.name}</td></tr>}
      {group.accounts.map((a) => {
        const href = a.id ? glHref(a.id, from, to) : null;
        return (
          <tr key={`${group.code}-${a.code || a.name}`}>
            <td className={cn(rTd, single ? "pl-8" : "pl-12")}>
              {href ? <Link href={href} className="text-[#408dfb] hover:underline">{a.name}</Link> : a.name}
            </td>
            <td className={rTdR}>{href ? <Link href={href} className="text-[#408dfb] hover:underline"><Amount value={a.amount} /></Link> : <Amount value={a.amount} />}</td>
          </tr>
        );
      })}
      {!single && <tr className="font-semibold"><td className={cn(rTd, "pl-8")}>Total for {group.name}</td><td className={rTdR}><Amount value={group.total} /></td></tr>}
    </>
  );
}

export function TotalRow({ label, value, strong = true }) {
  return (
    <tr className={cn("border-y border-[#ebeaf2]", strong && "font-semibold")}>
      <td className={cn(rTd, "py-3")}>{label}</td>
      <td className={cn(rTdR, "py-3")}><Amount value={value} className={Number(value) < 0 ? "text-danger-ink" : ""} /></td>
    </tr>
  );
}

/* ---------- Horizontal (T-format) Profit and Loss, as in Zoho Books ---------- */

const NON_OPERATING_INCOME = "4200";

const tRow = "flex items-baseline justify-between gap-4 py-2";
const tAmt = "tabular text-right";

function TAmount({ value, href }) {
  const n = Number(value) || 0;
  const text = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  return href
    ? <Link href={href} className={cn(tAmt, "text-[#408dfb] hover:underline")}>{text}</Link>
    : <span className={cn(tAmt, n < 0 && "text-danger-ink")}>{text}</span>;
}

/** A plain line with an amount (Opening stock ...). */
function TLine({ label, value, href }) {
  return <div className={cn(tRow, "pl-3")}><span className="text-sm uppercase">{label}</span><TAmount value={value} href={href} /></div>;
}

/** A section: heading, its accounts as bullets (amounts open the general ledger), and its total. */
function TSection({ title, groups, total, from, to }) {
  const accounts = groups.flatMap((g) => g.accounts.map((a) => ({ ...a, group: g.name })));
  return (
    <div className="mt-4">
      <div className="border-b border-line pb-2 text-sm font-semibold uppercase">{title}</div>
      {accounts.map((a) => (
        <div key={`${a.group}-${a.code || a.name}`} className={cn(tRow, "border-b border-line/60 pl-3 text-sm")}>
          <span>&bull; {a.name}</span>
          <TAmount value={a.amount} href={a.id ? glHref(a.id, from, to) : undefined} />
        </div>
      ))}
      <div className={cn(tRow, "justify-end gap-6 text-sm uppercase")}>
        <span>Total {title}</span><TAmount value={total} />
      </div>
    </div>
  );
}

const groupsOf = (head, pick = () => true) => (head?.groups ?? []).filter(pick);
const sumOf = (groups) => Math.round(groups.reduce((s, g) => s + (Number(g.total) || 0), 0) * 100) / 100;

/** Zoho's "Horizontal Profit and Loss": Expense on the left, Income on the right, net profit / loss under the expenses. */
export function HorizontalProfitAndLoss({ data, from, to }) {
  const cogs = groupsOf(data.costOfSales);
  const opex = groupsOf(data.operatingExpenses);
  const other = groupsOf(data.otherExpenses);
  const opIncome = groupsOf(data.income, (g) => g.code !== NON_OPERATING_INCOME);
  const nonOpIncome = groupsOf(data.income, (g) => g.code === NON_OPERATING_INCOME);
  return (
    <div className="px-4 pb-6">
      <div className="mx-auto grid max-w-6xl overflow-hidden rounded-lg border border-line md:grid-cols-2">
        <div className="border-line px-5 pb-5 md:border-r">
          <h3 className="border-b border-line py-3 text-lg font-semibold italic">Expense</h3>
          <div className="mt-1">
            <TLine label="Opening Stock" value={0} />
            <TLine label="Purchases" value={0} />
          </div>
          <TSection title="Cost of Goods Sold" groups={cogs} total={sumOf(cogs)} from={from} to={to} />
          <TSection title="Operating Expense" groups={opex} total={sumOf(opex)} from={from} to={to} />
          <TSection title="Non Operating Expense" groups={other} total={sumOf(other)} from={from} to={to} />
          <div className={cn(tRow, "mt-5 rounded border border-line bg-surface px-3 py-3 text-sm font-semibold uppercase")}>
            <span>Net Profit/Loss</span><TAmount value={data.netProfit} />
          </div>
        </div>
        <div className="px-5 pb-5">
          <h3 className="border-b border-line py-3 text-lg font-semibold italic">Income</h3>
          <TSection title="Operating Income" groups={opIncome} total={sumOf(opIncome)} from={from} to={to} />
          <div className="mt-1"><TLine label="Closing Stock" value={0} /></div>
          <TSection title="Non Operating Income" groups={nonOpIncome} total={sumOf(nonOpIncome)} from={from} to={to} />
          <div className="mt-5 space-y-1 rounded border border-line bg-surface px-3 py-3 text-sm">
            <div className="flex justify-between"><span className="text-ink-muted">Gross profit</span><TAmount value={data.grossProfit} /></div>
            <div className="flex justify-between"><span className="text-ink-muted">Operating profit</span><TAmount value={data.operatingProfit} /></div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Horizontal (T-format) Balance Sheet ---------- */

/** One side's head (Assets / Liabilities / Equities): each group with its accounts and total, then the head total. */
function THead({ head, title, to }) {
  if (!head) return null;
  return (
    <div className="mt-4">
      <div className="border-b border-line pb-2 text-sm font-semibold uppercase">{title}</div>
      {head.groups.length === 0 && <div className={cn(tRow, "pl-3 text-sm text-ink-muted")}>No balances</div>}
      {head.groups.map((g) => (
        <div key={g.code}>
          {!(head.groups.length === 1 && g.code === head.code) && <div className={cn(tRow, "pl-3 text-sm font-semibold")}>{g.name}</div>}
          {g.accounts.map((a) => (
            <div key={`${g.code}-${a.code || a.name}`} className={cn(tRow, "border-b border-line/60 pl-6 text-sm")}>
              <span>&bull; {a.name}</span>
              <TAmount value={a.amount} href={a.id ? glHref(a.id, undefined, to) : undefined} />
            </div>
          ))}
          <div className={cn(tRow, "justify-end gap-6 pl-3 text-xs uppercase text-ink-muted")}><span>Total {g.name}</span><TAmount value={g.total} /></div>
        </div>
      ))}
      <div className={cn(tRow, "justify-end gap-6 text-sm font-semibold uppercase")}><span>Total {title}</span><TAmount value={head.total} /></div>
    </div>
  );
}

/** Horizontal Balance Sheet: Liabilities and Equities on the left, Assets on the right, both totals at the foot. */
export function HorizontalBalanceSheet({ data }) {
  return (
    <div className="px-4 pb-6">
      <div className="mx-auto grid max-w-6xl overflow-hidden rounded-lg border border-line md:grid-cols-2">
        <div className="flex flex-col border-line px-5 pb-5 md:border-r">
          <h3 className="border-b border-line py-3 text-lg font-semibold italic">Liabilities &amp; Equities</h3>
          <THead head={data.liabilities} title="Liabilities" to={data.asOf} />
          <THead head={data.equity} title="Equities" to={data.asOf} />
          <div className={cn(tRow, "mt-auto rounded border border-line bg-surface px-3 py-3 text-sm font-semibold uppercase")}>
            <span>Total Liabilities &amp; Equities</span><TAmount value={data.totalLiabilitiesAndEquity} />
          </div>
        </div>
        <div className="flex flex-col px-5 pb-5">
          <h3 className="border-b border-line py-3 text-lg font-semibold italic">Assets</h3>
          <THead head={data.assets} title="Assets" to={data.asOf} />
          <div className={cn(tRow, "mt-auto rounded border border-line bg-surface px-3 py-3 text-sm font-semibold uppercase")}>
            <span>Total Assets</span><TAmount value={data.assets?.total} />
          </div>
        </div>
      </div>
    </div>
  );
}
