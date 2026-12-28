import Link from "next/link";
import { FileText } from "lucide-react";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS, invoiceHref, money, sourceLabel, txnType } from "@/components/admin/finance/books/books-parts";

/*
 * Account Transactions of one account (the general ledger report): opening balance "As On", every posted line
 * (transaction details = the other side of the entry and every line of it, type, transaction#, debit, credit, line amount
 * and running balance Dr/Cr), total debits and credits of the period, closing balance. Shown on the general ledger report and on
 * the account's own page. Server component.
 */

const zth = "border-y border-[#ebeaf2] px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6c718a] whitespace-nowrap";
const zthR = cn(zth, "text-right");
const ztd = "border-b border-[#f0f0f4] px-4 py-3 align-top text-[14px]";
const ztdR = cn(ztd, "text-right tabular-nums whitespace-nowrap");
const blue = "text-[#408dfb]";

/** Signed running amount -> "2,558.71 Dr" on the account's normal side. */
function drCr(n, nb) {
  const v = Number(n) || 0;
  if (v === 0) return "0.00";
  const side = v > 0 ? nb : nb === "Dr" ? "Cr" : "Dr";
  return `${money(Math.abs(v))} ${side}`;
}
/** Balance on its own side column: [debit, credit]. */
function sideOf(n, nb) {
  const v = Number(n) || 0;
  if (v === 0) return ["0.00", ""];
  const dr = (v > 0 && nb === "Dr") || (v < 0 && nb === "Cr");
  return dr ? [money(Math.abs(v)), ""] : ["", money(Math.abs(v))];
}

/** Every line of the entry under the row, like the journal: account, party / order, Dr, Cr; this account's own line in bold. */
function EntryLines({ l }) {
  const lines = l.entryLines ?? [];
  if (!lines.length) return null;
  const more = (l.entryLineCount ?? lines.length) - lines.length;
  const td = "border-t border-[#f0f0f4] px-2 py-1 align-top";
  return (
    <table className="mt-2 w-full border-collapse rounded border border-[#ebeaf2] bg-[#fafbfd] text-[12px]">
      <thead>
        <tr className="text-[10px] uppercase tracking-[0.04em] text-[#6c718a]">
          <th className="px-2 py-1 text-left font-semibold">Account</th><th className="px-2 py-1 text-left font-semibold">Party / Order</th>
          <th className="px-2 py-1 text-right font-semibold">Debit</th><th className="px-2 py-1 text-right font-semibold">Credit</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((e, k) => (
          <tr key={k} className={e.thisAccount ? "font-semibold text-[#21263c]" : "text-[#3b4057]"}>
            <td className={td}>
              <span className="text-[#6c718a]">{e.accountCode}</span> {e.accountName}
              {e.description && e.description !== l.description && <div className="font-normal text-[11px] text-ink-muted">{e.description}</div>}
            </td>
            <td className={cn(td, "break-all")}>
              {e.partyName && <div>{e.partyName}</div>}
              {e.refType === "order" && e.refId ? <div className="font-normal text-[11px] text-ink-muted">{e.refId}</div>
                : e.refId ? <div className="font-normal text-[11px] text-ink-muted">{e.refType}: {e.refId}</div> : null}
            </td>
            <td className={cn(td, "text-right tabular-nums whitespace-nowrap")}>{e.debit ? money(e.debit) : ""}</td>
            <td className={cn(td, "text-right tabular-nums whitespace-nowrap")}>{e.credit ? money(e.credit) : ""}</td>
          </tr>
        ))}
        {more > 0 && (
          <tr><td colSpan={4} className={cn(td, "text-[11px]")}>
            <Link href={`${BOOKS}/journals/${l.journalId}`} className={cn(blue, "hover:underline")}>+{more} more line{more > 1 ? "s" : ""}: open {l.journalNo}</Link>
          </td></tr>
        )}
      </tbody>
    </table>
  );
}

/** d = the general-ledger API result (account, from, to, opening, items, totalDebit, totalCredit, closing). */
export function AccountLedger({ d, showAccountColumn: wantAccountColumn = true }) {
  // the Account column only says something on a group's ledger (which account of the group each line is in)
  const showAccountColumn = wantAccountColumn && Boolean(d.members);
  const nb = d.account?.normalBalance ?? "Dr";
  const [openDr, openCr] = sideOf(d.opening, nb);
  const [closeDr, closeCr] = sideOf(d.closing, nb);
  const lead = showAccountColumn ? 4 : 3;
  // Line amount and running balance (opening + every line so far), on the account's normal side.
  const sign = nb === "Dr" ? 1 : -1;
  const rows = d.items.reduce((out, l) => {
    const amt = sign * ((Number(l.debit) || 0) - (Number(l.credit) || 0));
    const prev = out.length ? out[out.length - 1].run : Number(d.opening) || 0;
    out.push({ l, amt, run: prev + amt });
    return out;
  }, []);
  return (
    <>
      <div className="px-4 pt-7 pb-5 text-center">
        <p className="text-[13px] text-[#6c718a]">Agrolink Manufacturing Pvt. Ltd.</p>
        <h2 className="mt-1 text-xl font-normal text-[#21263c]">Account Transactions</h2>
        <p className="mt-1 text-[13px]"><span className="text-[#6c718a]">Basis : </span>Accrual</p>
        <p className="mt-2 text-[17px] text-[#21263c]">{d.account.name}</p>
        <p className="mt-1 text-[13px] text-[#21263c]">From {formatDate(d.from)} To {formatDate(d.to)}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1000px] border-collapse">
          <thead>
            <tr>
              <th className={zth}>Date</th>{showAccountColumn && <th className={zth}>Account</th>}<th className={zth}>Transaction Details</th><th className={zth}>Transaction Type</th>
              <th className={zth}>Transaction#</th><th className={zthR}>Debit</th><th className={zthR}>Credit</th><th className={zthR}>Amount</th><th className={zthR}>Balance</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className={cn(ztd, "whitespace-nowrap")}>As On {formatDate(d.from)}</td>
              <td className={ztd} colSpan={lead}>Opening Balance</td>
              <td className={ztdR}>{openDr}</td><td className={ztdR}>{openCr}</td><td className={ztdR} /><td className={ztdR}>{drCr(d.opening, nb)}</td>
            </tr>
            {d.items.length === 0 && <tr><td colSpan={lead + 5} className={cn(ztd, "py-8 text-center text-ink-muted")}>No transactions in this period.</td></tr>}
            {rows.map(({ l, amt, run }, i) => {
              return (
                <tr key={`${l.journalId}-${i}`} className="hover:bg-[#f7f9fc]">
                  <td className={cn(ztd, "whitespace-nowrap")}>{formatDate(l.date)}</td>
                  {showAccountColumn && <td className={ztd}>{l.accountName ?? d.account.name}</td>}
                  <td className={cn(ztd, "min-w-[420px] text-[13px]")}>
                    {l.against.length > 0 && <div>{l.against.slice(0, 2).join(", ")}{l.against.length > 2 ? ` +${l.against.length - 2}` : ""}</div>}
                    <div className="text-[12px] text-ink-soft">{l.description || l.narration}</div>
                    <EntryLines l={l} />
                    {l.hasDocuments && (
                      <a href={invoiceHref({ journal: l.journalId })} target="_blank" rel="noopener noreferrer" title="View document" className={cn(blue, "mt-1 inline-flex")}><FileText className="size-3.5" /></a>
                    )}
                  </td>
                  <td className={cn(ztd, "whitespace-nowrap")}>{txnType(l.source)}<div className="text-[11px] text-ink-muted">{sourceLabel(l.source)}</div></td>
                  <td className={cn(ztd, "whitespace-nowrap")}><Link href={`${BOOKS}/journals/${l.journalId}`} className={cn(blue, "hover:underline")}>{l.journalNo}</Link></td>
                  <td className={cn(ztdR, blue)}>{l.debit ? money(l.debit) : ""}</td>
                  <td className={cn(ztdR, blue)}>{l.credit ? money(l.credit) : ""}</td>
                  <td className={cn(ztdR, blue)}>{drCr(amt, nb)}</td>
                  <td className={ztdR}>{drCr(run, nb)}</td>
                </tr>
              );
            })}
            <tr className="font-medium">
              <td className={ztd} />
              <td className={ztd} colSpan={lead}>Total Debits and Credits ({formatDate(d.from)} - {formatDate(d.to)})</td>
              <td className={ztdR}>{money(d.totalDebit)}</td><td className={ztdR}>{money(d.totalCredit)}</td><td className={ztdR} /><td className={ztdR} />
            </tr>
            <tr className="font-medium">
              <td className={cn(ztd, "whitespace-nowrap")}>As On {formatDate(d.to)}</td>
              <td className={ztd} colSpan={lead}>Closing Balance</td>
              <td className={ztdR}>{closeDr}</td><td className={ztdR}>{closeCr}</td><td className={ztdR} /><td className={ztdR}>{drCr(d.closing, nb)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}
