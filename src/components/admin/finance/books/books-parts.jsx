import { cn } from "@/lib/utils";

export const BOOKS = "/admin/accounts";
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
  razorpay: "Razorpay",
  cod: "COD",
  payout: "Seller payout",
  bank: "Bank statement",
  order: "Orders",
  order_delivery: "Order delivered",
  order_shipping_fee: "Shipping fee",
  order_payment: "Online payment",
  order_advance_kept: "Advance kept (RTO)",
  order_courier: "COD + courier",
  order_rto_freight: "RTO freight",
  courier: "Courier",
  expense: "Expense",
  bill: "Bill",
  vendor_payment: "Payment made",
  seller_payout: "Seller payout",
  razorpay_settlement: "Razorpay settlement",
  order_refund: "Refund",
  courier_wallet: "Delhivery wallet",
  sales_doc: "Sales invoice",
  sales_receipt: "Payment received",
};

export const sourceLabel = (s) => SOURCE_LABEL[s] ?? String(s ?? "").replace(/_/g, " ");

/** Plain table wrapper with the panel's table look. */
export function BooksTable({ children, className }) {
  return (
    <div className={cn("overflow-x-auto scrollbar-thin", className)}>
      <table className="w-full min-w-[640px] text-sm">{children}</table>
    </div>
  );
}

export const th = "border-b border-line bg-surface px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted";
export const thR = cn(th, "text-right");
export const td = "border-b border-line px-3 py-2 align-top text-ink";
export const tdR = cn(td, "text-right");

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
  const link = "font-medium text-brand-700 hover:underline whitespace-nowrap";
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
