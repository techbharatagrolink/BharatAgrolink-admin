import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PermissionDenied } from "@/components/ui/states";
import { BOOKS, BOOKS_PERMISSION } from "@/components/admin/finance/books/books-parts";
import { REPORTS } from "@/components/admin/finance/books/report-parts";

export const metadata = { title: "Reports" };

/* Zoho Books' Reports Center, by category. href = built; null = comes with a later module (named in `later`). */
const CATEGORIES = [
  { name: "Business Overview", reports: [
    { name: "Profit and Loss", href: `${REPORTS}/profit-and-loss` },
    { name: "Balance Sheet", href: `${REPORTS}/balance-sheet` },
    { name: "Cash Flow Statement", href: `${REPORTS}/cash-flow` },
    { name: "Profit and Loss (Schedule III)", later: "CA format" },
    { name: "Business Performance Ratios", href: `${REPORTS}/business-performance-ratios` },
  ] },
  { name: "Accountant", reports: [
    { name: "Trial Balance", href: `${BOOKS}/trial-balance` },
    { name: "General Ledger", href: `${BOOKS}/general-ledger` },
    { name: "Day Book", href: `${REPORTS}/day-book` },
    { name: "Journal Report", href: `${REPORTS}/journal-report` },
    { name: "Detailed General Ledger", href: `${REPORTS}/detailed-general-ledger` },
    { name: "Account Type Summary", href: `${REPORTS}/account-type-summary` },
    { name: "Account Transactions", href: `${REPORTS}/account-transactions` },
    { name: "Journals", href: `${BOOKS}/journals` },
    { name: "Manual Journals", href: `${BOOKS}/manual-journals` },
  ] },
  { name: "Taxes", reports: [
    { name: "GST Summary (output, input, TCS)", href: `${REPORTS}/gst-summary` },
    { name: "GSTR-1 (with portal JSON)", href: `${REPORTS}/gstr-1` },
    { name: "GSTR-3B", href: `${REPORTS}/gstr-3b` },
    { name: "GSTR-2B Reconciliation", href: `${REPORTS}/gstr-2b` },
    { name: "HSN-wise Summary", href: `${REPORTS}/gstr-1` },
    { name: "TCS Payable Summary (GSTR-8)", later: "GST Filing" },
  ] },
  { name: "Sales & Receivables", reports: [
    { name: "Sales by Customer", href: `${REPORTS}/sales-by-customer` },
    { name: "Sales by Item", href: `${REPORTS}/sales-by-item` },
    { name: "Service Revenue by Seller", href: `${REPORTS}/service-revenue-by-seller` },
    { name: "Service Revenue by Month", href: `${REPORTS}/service-revenue-by-month` },
    { name: "Customer Balance Summary", href: `${REPORTS}/customer-balances` },
    { name: "AR Aging Summary", href: `${REPORTS}/ar-aging` },
    { name: "Invoice Details", href: `${REPORTS}/invoice-details` },
    { name: "Payments Received", href: `${REPORTS}/payments-received` },
    { name: "Credit Note Details", href: `${BOOKS}/sales/credit-notes` },
  ] },
  { name: "Purchases & Payables", reports: [
    { name: "Expenses by Category", href: `${REPORTS}/expenses-by-category` },
    { name: "Expense Details", href: `${BOOKS}/purchases/expenses` },
    { name: "Purchases by Vendor", href: `${REPORTS}/purchases-by-vendor` },
    { name: "Vendor Balance Summary", href: `${REPORTS}/vendor-balances` },
    { name: "Payable Summary", href: `${REPORTS}/payables-summary` },
    { name: "AP Aging Summary", href: `${REPORTS}/ap-aging` },
    { name: "Bill Details", href: `${BOOKS}/purchases/bills` },
    { name: "Payments Made", href: `${BOOKS}/purchases/payments` },
    { name: "Vendor Credit Details", href: `${BOOKS}/purchases/vendor-credits` },
    { name: "Recurring Bills / Expenses", href: `${BOOKS}/purchases/recurring` },
  ] },
  { name: "Marketplace Settlement & Refunds", reports: [
    { name: "Customer Refund Register", href: `${REPORTS}/customer-refunds` },
    { name: "Refund Credits Passbook", href: `${REPORTS}/refund-credits` },
    { name: "Seller Remittance", href: `${REPORTS}/seller-remittance` },
    { name: "Payment & Fund Allocation", href: `${REPORTS}/payment-allocation` },
    { name: "COD Reconciliation", href: `${REPORTS}/cod-reconciliation` },
    { name: "Finance Exceptions", href: `${REPORTS}/finance-exceptions` },
  ] },
  { name: "Banking", reports: [
    { name: "Reconciliation Status", href: `${BOOKS}/banking` },
    { name: "Bank Rules", href: `${BOOKS}/banking/rules` },
  ] },
  { name: "Activity", reports: [
    { name: "Activity Logs & Audit Trail", href: `${REPORTS}/audit-trail` },
    { name: "Transaction Proof", href: `${REPORTS}/transaction-proof` },
    { name: "Exception Report (posting rules)", href: `${BOOKS}` },
  ] },
];

export default async function ReportsCenterPage() {
  const { allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Reports" /><PermissionDenied module="Books" /></>);
  return (
    <>
      <PageHeader title="Reports Center" description="All reports run from the posted ledger entries. Greyed ones arrive with the module named next to them." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {CATEGORIES.map((c) => (
          <Card key={c.name} className="px-4 py-3">
            <h3 className="mb-2 text-sm font-semibold text-ink">{c.name}</h3>
            <ul className="space-y-1.5 text-sm">
              {c.reports.map((r) => (
                <li key={r.name} className="flex items-center justify-between gap-2">
                  {r.href ? (
                    <Link href={r.href} className="text-[#408dfb] hover:underline">{r.name}</Link>
                  ) : (
                    <>
                      <span className="text-ink-muted">{r.name}</span>
                      <Badge tone="neutral">{r.later}</Badge>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </>
  );
}
