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
export function PeriodForm({ path, params, extra = {}, children }) {
  const keep = (over) => new URLSearchParams(Object.entries({ ...extra, ...over }).filter(([, v]) => v)).toString();
  return (
    <div className="border-b border-line px-4 py-3">
      <form method="get" className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-ink-muted">From<Input type="date" name="from" defaultValue={params.from ?? ""} className="mt-1 w-40" /></label>
        <label className="text-xs text-ink-muted">To<Input type="date" name="to" defaultValue={params.to ?? ""} className="mt-1 w-40" /></label>
        {children}
        <Button type="submit" size="sm">Run Report</Button>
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

export function ReportTitle({ title, from, to, asOf }) {
  return (
    <div className="px-4 pt-5 pb-3 text-center">
      <p className="text-xs text-ink-muted">Agrolink Manufacturing Pvt. Ltd. (Bharat Agrolink)</p>
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <p className="text-xs text-ink-muted">{asOf ? `As of ${formatDate(asOf)}` : `From ${formatDate(from)} To ${formatDate(to)}`}</p>
    </div>
  );
}

const glHref = (accountId, from, to) => `${BOOKS}/general-ledger?accountId=${accountId}${from ? `&from=${from}` : ""}${to ? `&to=${to}` : ""}`;

/** Rows of one head (Income, Assets ...): sub-groups with their accounts and totals. */
export function HeadRows({ head, title, from, to }) {
  if (!head) return null;
  return (
    <>
      <tr className="bg-surface/60"><td className={cn(td, "font-semibold")} colSpan={2}>{title ?? head.name}</td></tr>
      {head.groups.length === 0 && <tr><td className={cn(td, "pl-6 text-ink-muted")} colSpan={2}>No balances</td></tr>}
      {head.groups.map((g) => (
        <GroupRows key={g.code} group={g} single={head.groups.length === 1 && g.code === head.code} from={from} to={to} />
      ))}
      <tr className="font-semibold"><td className={td}>Total for {title ?? head.name}</td><td className={tdR}><Amount value={head.total} /></td></tr>
    </>
  );
}

function GroupRows({ group, single, from, to }) {
  return (
    <>
      {!single && <tr><td className={cn(td, "pl-6 font-medium text-ink-soft")} colSpan={2}>{group.name}</td></tr>}
      {group.accounts.map((a) => (
        <tr key={`${group.code}-${a.code || a.name}`}>
          <td className={cn(td, single ? "pl-6" : "pl-10")}>
            {a.id ? <Link href={glHref(a.id, from, to)} className="hover:text-brand-700 hover:underline">{a.name}</Link> : a.name}
            {a.code && <span className="ml-2 text-xs text-ink-muted">{a.code}</span>}
          </td>
          <td className={tdR}><Amount value={a.amount} /></td>
        </tr>
      ))}
      {!single && <tr><td className={cn(td, "pl-6 text-ink-soft")}>Total for {group.name}</td><td className={cn(tdR, "text-ink-soft")}><Amount value={group.total} /></td></tr>}
    </>
  );
}

export function TotalRow({ label, value, strong = true }) {
  return (
    <tr className={cn(strong && "bg-brand-50/40 font-semibold")}>
      <td className={td}>{label}</td>
      <td className={tdR}><Amount value={value} className={Number(value) < 0 ? "text-danger-ink" : ""} /></td>
    </tr>
  );
}
