import { Badge } from "@/components/ui/badge";
import { BOOKS, ZStatus } from "@/components/admin/finance/books/books-parts";

/* Server-side bits shared by the Sales pages. */

export const SALES = `${BOOKS}/sales`;

const SOURCE = {
  bal_service: ["BAL service charge", "info"],
  banner_ad: ["Banner ad (app)", "success"],
  offline: ["Ad invoice", "warning"],
  payout: ["Deducted from payout", "info"],
};
export const SOURCE_LABEL = Object.fromEntries(Object.entries(SOURCE).map(([k, [l]]) => [k, l]));

export function SourceBadge({ source }) {
  const [label, tone] = SOURCE[source] ?? [source, "neutral"];
  return <Badge tone={tone}>{label}</Badge>;
}

const STATUS = { open: ["Open", "info"], partial: ["Partially Paid", "warning"], paid: ["Paid", "success"], void: ["Void", "neutral"], overdue: ["Overdue", "danger"] };

export function SalesStatus({ status, dueDate, settledBy }) {
  const overdue = settledBy !== "payout" && ["open", "partial"].includes(status) && dueDate && String(dueDate) < new Date().toISOString().slice(0, 10);
  const [label, tone] = STATUS[overdue ? "overdue" : status] ?? [status, "neutral"];
  return <ZStatus tone={tone}>{status === "open" && settledBy === "payout" ? "To deduct in payout" : label}</ZStatus>;
}
