import { cn } from "@/lib/utils";

export const BOOKS = "/admin/accounts";

/** Edit page of the document an entry belongs to (expense, bill, payment), or null: such entries are edited there. */
export function documentEditHref(doc) {
  if (!doc?.id) return null;
  if (doc.kind === "expense") return `${BOOKS}/purchases/expenses/${doc.id}/edit`;
  if (doc.kind === "bill") return `${BOOKS}/purchases/bills/${doc.id}/edit`;
  if (doc.kind === "payment") return `${BOOKS}/purchases/payments/${doc.id}`;
  if (doc.kind === "credit") return `${BOOKS}/purchases/vendor-credits/${doc.id}/edit`;
  return null;
}
export const BOOKS_PERMISSION = "finance.books";

const money2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Accounting amount: 2 decimals, Indian grouping; zero shows as a dash. */
export function money(value) {
  const n = Number(value) || 0;
  return n === 0 ? "—" : money2.format(n);
}

/** Signed balance with Dr / Cr marker for an account (positive = its normal side). */
export function balanceText(balance, normalBalance) {
  const n = Number(balance) || 0;
  if (n === 0) return "—";
  const side = n > 0 ? normalBalance : normalBalance === "Dr" ? "Cr" : "Dr";
  return `${money2.format(Math.abs(n))} ${side}`;
}

export function Amount({ value, className }) {
  return <span className={cn("tabular whitespace-nowrap", className)}>{money(value)}</span>;
}

export const CLASS_LABEL = { asset: "Asset", liability: "Liability", equity: "Equity", income: "Income", expense: "Expense" };

export const SOURCE_LABEL = {
  manual: "Manual",
  reversal: "Reversal",
  opening: "Opening balance",
  refund_credits_opening: "Refund Credits opening",
  razorpay: "Razorpay",
  cod: "COD",
  payout: "Seller payout",
  bank: "Bank statement",
  order: "Orders",
  order_delivery: "Order delivered",
  order_shipping_fee: "Shipping fee",
  order_payment: "Online payment",
  order_advance_kept: "Advance kept (RTO)",
  order_cancel: "Order cancelled (refund due)",
  order_courier: "COD + courier",
  order_rto_freight: "RTO freight",
  courier: "Courier",
  expense: "Expense",
  bill: "Bill",
  vendor_payment: "Payment made",
  vendor_credit: "Vendor credit",
  seller_payout: "Seller payout",
  razorpay_settlement: "Razorpay settlement",
  order_refund: "Refund",
  courier_wallet: "Delhivery wallet",
  meta_invoice: "Meta ads invoice",
  meta_topup: "Meta wallet top-up",
  zoho_wallet: "Imported wallet journal",
  transfer: "Transfer Fund",
  sales_doc: "Sales invoice",
  sales_receipt: "Payment received",
};

export const sourceLabel = (s) => SOURCE_LABEL[s] ?? String(s ?? "").replace(/_/g, " ");

/** Plain table wrapper with the panel's table look. */
export function BooksTable({ children, className }) {
  return (
    <div className={cn("overflow-x-auto scrollbar-thin", className)}>
      <table className="w-full min-w-[640px] border-collapse text-[13px] text-[#21263c] [&_tbody_tr:hover]:bg-[#f7f9fd]">{children}</table>
    </div>
  );
}

/* Zoho Books table look: light grey header with small grey capitals, airy rows, thin row lines, blue links. */
export const th = "border-y border-[#ebeaf2] bg-[#f9f9fb] px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6c718a] whitespace-nowrap";
export const thR = cn(th, "text-right");
export const td = "border-b border-[#f0f0f4] px-3 py-2.5 align-top";
export const tdR = cn(td, "text-right tabular-nums");
/** Zoho's link blue, for names / numbers / amounts that open something. */
export const zLink = "text-[#408dfb] hover:underline";

/** /admin/accounts/invoice link (src/app/admin/accounts/invoice/route.js): by entry id or by document key. */
export function invoiceHref({ journal, docKey }, download = false) {
  const q = new URLSearchParams(docKey ? { key: docKey } : { journal: String(journal) });
  if (download) q.set("download", "1");
  return `/admin/accounts/invoice?${q}`;
}

/**
 * "View" / "Download" invoice links of an entry (journal id) or of one document (docKey). They open in a new
 * tab; Download opens the print dialog to save the invoice as a PDF.
 */
export function InvoiceLinks({ journal, docKey, compact = false, className }) {
  if (!journal && !docKey) return null;
  const link = "text-[#408dfb] hover:underline whitespace-nowrap";
  return (
    <span className={cn("inline-flex items-center gap-2 text-xs", className)}>
      <a href={invoiceHref({ journal, docKey })} target="_blank" rel="noopener noreferrer" className={link} title="View invoice">
        {compact ? "View" : "View invoice"}
      </a>
      <a href={invoiceHref({ journal, docKey }, true)} target="_blank" rel="noopener noreferrer" className={link} title="Download invoice (Save as PDF)">
        {compact ? "Download" : "Download invoice"}
      </a>
    </span>
  );
}

const Z_TONE = { success: "text-[#12a453]", warning: "text-[#e88d14]", danger: "text-[#f26a3c]", info: "text-[#408dfb]", neutral: "text-[#6c718a]" };

/** Zoho list status: coloured capitals, no pill (PAID, OVERDUE, OPEN ...). */
export function ZStatus({ tone = "neutral", children }) {
  return <span className={cn("whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.04em]", Z_TONE[tone] ?? Z_TONE.neutral)}>{children}</span>;
}

/** Zoho's "Transaction Type" for an entry source (Journal, Expense, Bill, Invoice ...). */
const TXN_TYPE = {
  manual: "Journal", opening: "Opening Balance", refund_credits_opening: "Opening Balance", reversal: "Journal", expense: "Expense", bill: "Bill", vendor_payment: "Payment Made",
  vendor_credit: "Vendor Credits", sales_doc: "Invoice", sales_receipt: "Customer Payment", bank: "Bank Transaction", zoho_wallet: "Journal", transfer: "Transfer Fund",
};
export const txnType = (source) => TXN_TYPE[source] ?? sourceLabel(source);
