import Link from "next/link";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { money, sourceLabel, txnType } from "@/components/admin/finance/books/books-parts";

/*
 * Account Transactions grouped: the same ledger as AccountLedger, but entries that come one per order (sales,
 * courier, payouts, Razorpay...) are added up into one row per day, per month or per transaction type, with
 * the count of entries, debits, credits, net amount and running balance. Each day / month row opens the line-wise
 * ledger for just that period. Server component.
 */

export const LEDGER_VIEWS = [["lines", "Line wise"], ["day", "Group: Day wise"], ["month", "Group: Month wise"], ["type", "Group: Transaction type"]];

const zth = "border-y border-[#ebeaf2] px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6c718a] whitespace-nowrap";
const zthR = cn(zth, "text-right");
const ztd = "border-b border-[#f0f0f4] px-4 py-3 align-top text-[14px]";
const ztdR = cn(ztd, "text-right tabular-nums whitespace-nowrap");
const blue = "text-[#408dfb]";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function drCr(n, nb) {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  if (v === 0) return "0.00";
  return `${money(Math.abs(v))} ${v > 0 ? nb : nb === "Dr" ? "Cr" : "Dr"}`;
}
const lastDay = (ym) => { const [y, m] = ym.split("-").map(Number); return `${ym}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`; };

/** View switcher links: keeps the period, changes ?view=. */
export function LedgerViewTabs({ path, period, view, d }) {
  const q = (v, extra = {}) => new URLSearchParams(Object.entries({ ...period, view: v === "lines" ? "" : v, ...extra }).filter(([, x]) => x)).toString();
  const shown = !!d?.showReversed;
  return (
    <div className="flex flex-wrap items-center gap-1.5 px-4 pt-3 text-[13px]">
      {LEDGER_VIEWS.map(([k, l]) => (
        <Link key={k} href={`${path}?${q(k, { showReversed: shown ? "1" : "" })}`}
          className={cn("rounded border px-3 py-1", view === k ? "border-[#408dfb] bg-[#eef4fe] text-[#2f7ae5]" : "border-[#d6d6e0] text-ink hover:bg-[#f2f3f7]")}>{l}</Link>
      ))}
      {d && (shown || d.hiddenReversed > 0) && (
        <Link href={`${path}?${q(view, { showReversed: shown ? "" : "1" })}`} className="ml-auto text-[12px] text-[#408dfb] hover:underline"
          title="An entry and its reversal in the same period cancel out; balances are the same either way.">
          {shown ? "Hide reversed entries" : `Show reversed entries (${d.hiddenReversed} hidden)`}
        </Link>
      )}
    </div>
  );
}

/** d = the general-ledger API result; by = day | month | type; path = this page (for the drill-down links). */
export function AccountLedgerGrouped({ d, by, path }) {
  const nb = d.account?.normalBalance ?? "Dr";
  const sign = nb === "Dr" ? 1 : -1;
  const groups = new Map();
  for (const l of d.items) {
    const date = String(l.date).slice(0, 10);
    const key = by === "month" ? date.slice(0, 7) : by === "type" ? `${txnType(l.source)}|${sourceLabel(l.source)}` : date;
    if (!groups.has(key)) groups.set(key, { key, first: date, entries: new Set(), debit: 0, credit: 0 });
    const g = groups.get(key);
    g.entries.add(l.journalId);
    g.debit += Math.round((Number(l.debit) || 0) * 100);
    g.credit += Math.round((Number(l.credit) || 0) * 100);
  }
  const list = [...groups.values()];
  if (by === "type") list.sort((a, b) => (b.debit + b.credit) - (a.debit + a.credit));
  let run = Math.round((Number(d.opening) || 0) * 100);
  const rows = list.map((g) => {
    const amt = sign * (g.debit - g.credit);
    run += amt;
    return { ...g, amt: amt / 100, run: run / 100 };
  });
  const label = (g) => {
    if (by === "month") { const [y, m] = g.key.split("-"); return `${MONTHS[Number(m) - 1]} ${y}`; }
    if (by === "type") { const [t, s] = g.key.split("|"); return <>{t}{s && s !== t ? <div className="text-[11px] text-ink-muted">{s}</div> : null}</>; }
    return formatDate(g.key);
  };
  const drill = (g) => {
    if (by === "type") return null;
    const to = by === "month" ? lastDay(g.key) : g.key;
    const from = by === "month" ? `${g.key}-01` : g.key;
    return `${path}${path.includes("?") ? "&" : "?"}from=${from}&to=${to}`;
  };
  return (
    <>
      <div className="px-4 pt-7 pb-5 text-center">
        <p className="text-[13px] text-[#6c718a]">Agrolink Manufacturing Pvt. Ltd.</p>
        <h2 className="mt-1 text-xl font-normal text-[#21263c]">Account Transactions - {by === "month" ? "Month wise" : by === "type" ? "Transaction type wise" : "Day wise"}</h2>
        <p className="mt-2 text-[17px] text-[#21263c]">{d.account.name}</p>
        <p className="mt-1 text-[13px] text-[#21263c]">From {formatDate(d.from)} To {formatDate(d.to)}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] border-collapse">
          <thead>
            <tr>
              <th className={zth}>{by === "month" ? "Month" : by === "type" ? "Transaction Type" : "Date"}</th><th className={zthR}>Entries</th>
              <th className={zthR}>Debit</th><th className={zthR}>Credit</th><th className={zthR}>Amount</th>{by !== "type" && <th className={zthR}>Balance</th>}<th className={zth} />
            </tr>
          </thead>
          <tbody>
            {by !== "type" && (
              <tr><td className={cn(ztd, "whitespace-nowrap")}>As On {formatDate(d.from)}</td><td className={ztd} colSpan={4}>Opening Balance</td><td className={ztdR}>{drCr(d.opening, nb)}</td><td className={ztd} /></tr>
            )}
            {rows.length === 0 && <tr><td colSpan={7} className={cn(ztd, "py-8 text-center text-ink-muted")}>No transactions in this period.</td></tr>}
            {rows.map((g) => {
              const href = drill(g);
              return (
                <tr key={g.key} className="hover:bg-[#f7f9fc]">
                  <td className={cn(ztd, "whitespace-nowrap")}>{label(g)}</td>
                  <td className={ztdR}>{g.entries.size}</td>
                  <td className={cn(ztdR, blue)}>{g.debit ? money(g.debit / 100) : ""}</td>
                  <td className={cn(ztdR, blue)}>{g.credit ? money(g.credit / 100) : ""}</td>
                  <td className={cn(ztdR, blue)}>{drCr(g.amt, nb)}</td>
                  {by !== "type" && <td className={ztdR}>{drCr(g.run, nb)}</td>}
                  <td className={cn(ztd, "whitespace-nowrap text-[13px]")}>{href && <Link href={href} className={cn(blue, "hover:underline")}>View lines</Link>}</td>
                </tr>
              );
            })}
            <tr className="font-medium">
              <td className={ztd}>Total</td><td className={ztdR}>{d.items.length ? new Set(d.items.map((l) => l.journalId)).size : 0}</td>
              <td className={ztdR}>{money(d.totalDebit)}</td><td className={ztdR}>{money(d.totalCredit)}</td><td className={ztdR} />{by !== "type" && <td className={ztdR} />}<td className={ztd} />
            </tr>
            <tr className="font-medium">
              <td className={cn(ztd, "whitespace-nowrap")}>As On {formatDate(d.to)}</td><td className={ztd} colSpan={by === "type" ? 3 : 4}>Closing Balance</td>
              <td className={ztdR}>{drCr(d.closing, nb)}</td>{by !== "type" && <td className={ztd} />}<td className={ztd} />
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}
