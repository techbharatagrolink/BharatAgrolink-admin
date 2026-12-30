import Link from "next/link";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKS } from "@/components/admin/finance/books/books-parts";

/* Zoho-style pieces shared by the invoice and payment-received screens: the Journal tab under a document and the payment receipt. */

export const COMPANY = { name: "Agrolink Manufacturing Pvt. Ltd.", state: "Madhya Pradesh", country: "India", gstin: "23AAXCA0225H1ZU", email: "bharatagrolinkofficial@gmail.com", web: "www.bharatagrolink.com" };

const two = (n) => Number(n || 0).toFixed(2);
export const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
function below1000(n) {
  const h = Math.floor(n / 100), r = n % 100;
  const rest = r < 20 ? ONES[r] : `${TENS[Math.floor(r / 10)]}${r % 10 ? ` ${ONES[r % 10]}` : ""}`;
  return [h ? `${ONES[h]} Hundred` : "", rest].filter(Boolean).join(" ");
}
function intWords(n) {
  if (n === 0) return "Zero";
  const parts = [];
  for (const [size, name] of [[10000000, "Crore"], [100000, "Lakh"], [1000, "Thousand"]]) {
    if (n >= size) { parts.push(`${intWords(Math.floor(n / size))} ${name}`); n %= size; }
  }
  if (n) parts.push(below1000(n));
  return parts.join(" ");
}
/** "Indian Rupee One Thousand Seven Hundred Seventy Only", as on Zoho's receipt. */
export function rupeeWords(amount) {
  const signed = Math.round(Number(amount || 0) * 100);
  const paise = Math.abs(signed);
  const r = Math.floor(paise / 100), p = paise % 100;
  return `${signed < 0 ? "Minus " : ""}Indian Rupee ${intWords(r)}${p ? ` and ${intWords(p)} Paise` : ""} Only`;
}

/** Zoho's "Journal" tab under an invoice / payment: account, debit, credit and the total. */
export function DocJournal({ kind, date, lines, journal, empty, note, children }) {
  const dr = lines.reduce((s, l) => s + l.debit, 0);
  const cr = lines.reduce((s, l) => s + l.credit, 0);
  const h = "py-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6c718a]";
  return (
    <div className="px-6 pb-8">
      <div className="border-b border-[#ebeaf2]"><span className="inline-block border-b-2 border-[#408dfb] pb-2 text-[14px] font-medium text-ink">Journal</span></div>
      {lines.length === 0 ? <p className="py-6 text-sm text-ink-soft">{empty}</p> : (
        <>
          <div className="mt-4 text-xs text-[#408dfb]">Amount is displayed in your base currency <span className="ml-1 rounded bg-[#1f9d55] px-1 text-[10px] font-semibold text-white">INR</span></div>
          <h3 className="mt-3 text-[17px] font-medium text-ink">
            {kind} - {formatDate(date)}
            {journal?.id && <Link href={`${BOOKS}/journals/${journal.id}`} className="ml-3 text-[13px] font-normal text-[#408dfb] hover:underline">{journal.no}</Link>}
          </h3>
          {note && <p className="mt-1 text-[13px] text-ink-soft">{note}</p>}
          <table className="mt-3 w-full border-collapse text-[14px]">
            <thead className="border-b border-[#ebeaf2] bg-[#f9f9fb]">
              <tr><th className={cn(h, "px-0 text-left")}>Account</th><th className={cn(h, "w-40 text-right")}>Debit</th><th className={cn(h, "w-40 text-right")}>Credit</th></tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i} className="border-b border-[#f0f0f4]">
                  <td className="py-2.5"><Link href={`${BOOKS}/general-ledger?accountId=${l.accountId}`} className="text-ink hover:text-[#408dfb]">{l.accountName}</Link></td>
                  <td className="py-2.5 text-right tabular-nums">{two(l.debit)}</td>
                  <td className="py-2.5 text-right tabular-nums">{two(l.credit)}</td>
                </tr>
              ))}
              <tr className="font-semibold"><td /><td className="py-3 text-right tabular-nums">{two(dr)}</td><td className="py-3 text-right tabular-nums">{two(cr)}</td></tr>
            </tbody>
          </table>
          {children}
        </>
      )}
    </div>
  );
}

export function Ribbon({ text, tone }) {
  return (
    <div className="pointer-events-none absolute left-0 top-0 size-24 overflow-hidden">
      <div className={cn("absolute -left-8 top-5 w-36 -rotate-45 py-1 text-center text-[12px] text-white shadow", tone)}>{text}</div>
    </div>
  );
}

/** The payment receipt sheet, laid out like Zoho's "PAYMENT RECEIPT" template. */
export function ReceiptPaper({ r }) {
  const void_ = r.status === "void";
  const line = "grid grid-cols-[170px_1fr] items-end gap-2 border-b border-[#ebeaf2] pb-2 pt-5";
  return (
    <div className="relative mx-auto max-w-[800px] border border-[#e4e4ec] bg-white px-14 py-12 font-serif shadow-sm">
      <Ribbon text={void_ ? "Void" : "Paid"} tone={void_ ? "bg-[#6c718a]" : "bg-[#1f9d55]"} />
      <div className="flex items-start gap-8 border-b border-[#ebeaf2] pb-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-full.png" alt="Bharat Agrolink" className="h-20 w-auto" />
        <div className="text-[14px] leading-6 text-[#666]">
          <div className="mb-2 text-[18px] font-semibold text-[#222]">{COMPANY.name}</div>
          <div>{COMPANY.state}</div><div>{COMPANY.country}</div><div>GSTIN {COMPANY.gstin}</div><div>{COMPANY.email}</div><div>{COMPANY.web}</div>
        </div>
      </div>
      <h2 className="mt-10 text-center text-[16px] tracking-wide text-[#222]">PAYMENT RECEIPT</h2>
      <div className="mt-8 grid grid-cols-[1fr_180px] gap-8">
        <div className="text-[14px] text-[#666]">
          <div className={line}><span>Payment Date</span><span className="font-semibold text-[#222]">{formatDate(r.date)}</span></div>
          <div className={line}><span>Reference Number</span><span className="break-all font-semibold text-[#222]">{r.reference || "—"}</span></div>
          <div className={line}><span>Payment Mode</span><span className="font-semibold text-[#222]">{r.mode || "—"}</span></div>
          <div className={line}><span>Amount Received In Words</span><span className="font-semibold text-[#222]">{rupeeWords(r.amount)}</span></div>
        </div>
        <div className="flex h-32 flex-col items-center justify-center self-start bg-[#78ae54] text-white">
          <div className="text-[14px]">Amount Received</div>
          <div className="mt-1 text-[20px]">{inr(r.amount)}</div>
        </div>
      </div>
      <div className="mt-12 flex justify-between text-[14px]">
        <div>
          <div className="font-semibold text-[#666]">Received From</div>
          <div className="mt-2 font-semibold text-[#408dfb]">{r.customer}</div>
          {r.doc?.gstin && <div className="text-[#666]">GSTIN {r.doc.gstin}</div>}
          {r.customerEmail && <div className="text-[#666]">{r.customerEmail}</div>}
        </div>
        <div className="self-end text-[#666]">Authorized Signature</div>
      </div>
      {r.doc && (
        <div className="mt-10">
          <div className="mb-2 text-[15px] font-semibold text-[#222]">Payment for</div>
          <table className="w-full text-[13px]">
            <thead className="bg-[#f2f3f7] text-[#444]"><tr><th className="px-3 py-2 text-left">Invoice Number</th><th className="px-3 py-2 text-left">Invoice Date</th><th className="px-3 py-2 text-right">Invoice Amount</th><th className="px-3 py-2 text-right">Payment Amount</th></tr></thead>
            <tbody><tr className="border-b border-[#ebeaf2]">
              <td className="px-3 py-2.5">{r.doc.no}</td><td className="px-3 py-2.5">{formatDate(r.doc.date)}</td>
              <td className="px-3 py-2.5 text-right">{inr(r.doc.total)}</td><td className="px-3 py-2.5 text-right">{inr(r.amount)}</td>
            </tr></tbody>
          </table>
        </div>
      )}
    </div>
  );
}
