"use client";

import Link from "next/link";
import { Printer } from "lucide-react";
import { formatDate } from "@/lib/format";
import { printElement } from "@/components/admin/parity/marketing/print-button";
import { COMPANY, Ribbon, inr, rupeeWords } from "@/components/admin/finance/sales/sales-view";
import { PURCHASES } from "@/components/admin/finance/purchases/purchase-parts";

const PAPER_ID = "payment-made-paper";

/** Zoho's PDF/Print on a payment: prints the PAYMENTS MADE sheet alone (the browser's print-to-PDF). */
export function PrintPaperButton({ className, title }) {
  return (
    <button type="button" className={className} onClick={() => printElement(document.getElementById(PAPER_ID), title)}>
      <Printer className="size-3.5" />PDF/Print
    </button>
  );
}

/** The payment sheet, laid out like Zoho's "PAYMENTS MADE" template: Paid ribbon, details, the green Amount Paid box, Paid To and the bills paid. */
export function PaymentMadePaper({ p, placeOfSupply }) {
  const void_ = p.status === "void";
  const line = "grid grid-cols-[170px_1fr] items-end gap-2 border-b border-[#ebeaf2] pb-2 pt-5";
  return (
    <div id={PAPER_ID} className="relative mx-auto max-w-[800px] border border-[#e4e4ec] bg-white px-14 py-12 font-serif shadow-sm">
      <Ribbon text={void_ ? "Void" : "Paid"} tone={void_ ? "bg-[#6c718a]" : "bg-[#1f9d55]"} />
      <div className="flex items-start gap-8 border-b border-[#ebeaf2] pb-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-full.png" alt="Bharat Agrolink" className="h-20 w-auto" />
        <div className="text-[14px] leading-6 text-[#666]">
          <div className="mb-2 text-[18px] font-semibold text-[#222]">{COMPANY.name}</div>
          <div>{COMPANY.state}</div><div>{COMPANY.country}</div><div>GSTIN {COMPANY.gstin}</div><div>{COMPANY.email}</div><div>{COMPANY.web}</div>
        </div>
      </div>
      <h2 className="mt-10 text-center text-[16px] tracking-wide text-[#222]">PAYMENTS MADE</h2>
      <div className="mt-8 grid grid-cols-[1fr_180px] gap-8">
        <div className="text-[14px] text-[#666]">
          <div className={line}><span>Payment#</span><span className="font-semibold text-[#222]">{p.paymentNo}</span></div>
          <div className={line}><span>Payment Date</span><span className="font-semibold text-[#222]">{formatDate(p.date)}</span></div>
          <div className={line}><span>Reference Number</span><span className="break-all font-semibold text-[#222]">{p.reference || "—"}</span></div>
          <div className={line}><span>Paid To</span><span className="font-semibold text-[#222]">{p.vendorName}</span></div>
          <div className={line}><span>Place Of Supply</span><span className="font-semibold text-[#222]">{placeOfSupply || "—"}</span></div>
          <div className={line}><span>Payment Mode</span><span className="font-semibold text-[#222]">{p.mode || "—"}</span></div>
          <div className={line}><span>Paid Through</span><span className="font-semibold text-[#222]">{p.paidThroughName ?? p.paidThroughCode}</span></div>
          <div className={line}><span>Amount Paid In Words</span><span className="font-semibold text-[#222]">{rupeeWords(p.amount)}</span></div>
        </div>
        <div className="flex h-32 flex-col items-center justify-center self-start bg-[#78ae54] text-white">
          <div className="text-[14px]">Amount Paid</div>
          <div className="mt-1 text-[20px]">{inr(p.amount)}</div>
        </div>
      </div>
      <div className="mt-12 flex justify-between text-[14px]">
        <div>
          <div className="font-semibold text-[#666]">Paid To</div>
          <div className="mt-2 font-semibold text-[#408dfb]"><Link href={`${PURCHASES}/vendors/${p.vendorId}`} className="hover:underline">{p.vendorName}</Link></div>
          {p.vendorAddress && <div className="whitespace-pre-line text-[#666]">{p.vendorAddress}</div>}
          {p.vendorGstin && <div className="text-[#666]">GSTIN {p.vendorGstin}</div>}
          {p.vendorEmail && <div className="text-[#666]">{p.vendorEmail}</div>}
        </div>
        <div className="self-end text-[#666]">Authorized Signature</div>
      </div>
      {(p.bills ?? []).length > 0 && (
        <div className="mt-10">
          <div className="mb-2 text-[15px] font-semibold text-[#222]">Payment for</div>
          <table className="w-full text-[13px]">
            <thead className="bg-[#f2f3f7] text-[#444]"><tr><th className="px-3 py-2 text-left">Bill Number</th><th className="px-3 py-2 text-left">Bill Date</th><th className="px-3 py-2 text-right">Bill Amount</th><th className="px-3 py-2 text-right">Payment Amount</th></tr></thead>
            <tbody>
              {p.bills.map((b) => (
                <tr key={b.id} className="border-b border-[#ebeaf2]">
                  <td className="px-3 py-2.5"><Link href={`${PURCHASES}/bills/${b.id}`} className="text-[#408dfb] hover:underline">{b.billNo}</Link></td>
                  <td className="px-3 py-2.5">{formatDate(b.billDate)}</td>
                  <td className="px-3 py-2.5 text-right">{inr(b.payable)}</td><td className="px-3 py-2.5 text-right">{inr(b.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
