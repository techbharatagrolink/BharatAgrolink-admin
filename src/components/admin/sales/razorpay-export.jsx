"use client";

import { ExportButton } from "@/components/data-table/export-button";
import { exportRazorpayPaymentsAction } from "@/lib/actions/admin/razorpay-history";

const COLUMNS = [
  { label: "Date & time", value: (r) => (r.createdAt ? new Date(r.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "") },
  { label: "Payment ID", value: (r) => r.paymentId },
  { label: "Razorpay order ID", value: (r) => r.razorpayOrderId },
  { label: "Order ID", value: (r) => r.orderId },
  { label: "Pending order ID", value: (r) => r.pendingOrderId },
  { label: "Linked via", value: (r) => r.linkedVia },
  { label: "Sales person", value: (r) => r.salesPerson },
  { label: "Customer", value: (r) => r.customer },
  { label: "Amount (₹)", value: (r) => r.amount },
  { label: "Fee (₹)", value: (r) => r.fee ?? "" },
  { label: "GST on fee (₹)", value: (r) => r.tax ?? "" },
  { label: "Net (₹)", value: (r) => r.net ?? "" },
  { label: "Refunded (₹)", value: (r) => r.amountRefunded },
  { label: "Refund status", value: (r) => r.refundStatus },
  { label: "Status", value: (r) => r.status },
  { label: "Method", value: (r) => r.method },
  { label: "UTR / RRN", value: (r) => r.utr },
  { label: "RRN", value: (r) => r.rrn },
  { label: "UPI transaction ID", value: (r) => r.upiTransactionId },
  { label: "Bank transaction ID", value: (r) => r.bankTransactionId },
  { label: "Auth code", value: (r) => r.authCode },
  { label: "ARN", value: (r) => r.arn },
  { label: "UPI ID (VPA)", value: (r) => r.vpa },
  { label: "UPI account type", value: (r) => r.upiPayerAccountType },
  { label: "Bank", value: (r) => r.bank },
  { label: "Wallet", value: (r) => r.wallet },
  { label: "Card network", value: (r) => r.cardNetwork },
  { label: "Card last 4", value: (r) => r.cardLast4 },
  { label: "Card type", value: (r) => r.cardType },
  { label: "Card issuer", value: (r) => r.cardIssuer },
  { label: "International", value: (r) => (r.international ? "Yes" : "No") },
  { label: "Email", value: (r) => r.email },
  { label: "Phone", value: (r) => r.contact },
  { label: "Description", value: (r) => r.description },
  { label: "Notes", value: (r) => r.notes },
  { label: "Error code", value: (r) => r.errorCode },
  { label: "Error description", value: (r) => r.errorDescription },
  { label: "Error reason", value: (r) => r.errorReason },
  { label: "Error source", value: (r) => r.errorSource },
  { label: "Error step", value: (r) => r.errorStep },
];

/** Export every payment matching the filters (not only the page on screen). Super admins only. */
export function RazorpayExport({ filters }) {
  return <ExportButton name="razorpay-payment-history" label="Export all" columns={COLUMNS} load={() => exportRazorpayPaymentsAction(filters)} />;
}
