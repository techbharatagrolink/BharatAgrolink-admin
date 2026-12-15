import { BookOpen, FileText, ListTree, Scale, Settings } from "lucide-react";
import { LinkTabs } from "@/components/ui/page";
import { cn } from "@/lib/utils";

export const BOOKS = "/admin/finance/books";
export const BOOKS_PERMISSION = "finance.books";

const TABS = [
  { value: "accounts", label: "Chart of Accounts", href: `${BOOKS}/accounts`, icon: ListTree },
  { value: "journals", label: "Journals", href: `${BOOKS}/journals`, icon: FileText },
  { value: "trial-balance", label: "Trial Balance", href: `${BOOKS}/trial-balance`, icon: Scale },
  { value: "general-ledger", label: "General Ledger", href: `${BOOKS}/general-ledger`, icon: BookOpen },
  { value: "settings", label: "Lock & Audit", href: `${BOOKS}/settings`, icon: Settings },
];

export function BooksTabs({ active }) {
  return <LinkTabs tabs={TABS} active={active} />;
}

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
  bank: "Bank",
  order: "Orders",
  order_delivery: "Order delivered",
  order_shipping_fee: "Shipping fee",
  order_payment: "Online payment",
  order_advance_kept: "Advance kept (RTO)",
  order_courier: "COD + courier",
  order_rto_freight: "RTO freight",
  courier: "Courier",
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
