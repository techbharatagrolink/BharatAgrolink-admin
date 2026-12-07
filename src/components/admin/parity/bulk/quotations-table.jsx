"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Repeat, Trash2 } from "lucide-react";
import { convertBulkQuotationAction, deleteBulkQuotationAction, exportBulkQuotationsAction } from "@/lib/actions/admin/parity/bulk";
import { ExportButton } from "@/components/data-table/export-button";
import { formatDate, inr } from "@/lib/format";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { GridTable } from "@/components/data-table/grid-table";
import { BulkPager } from "./bulk-list";
import { CardsQuickView } from "@/components/data-table/record/cards-quick-view";

/** quotations.php grid with view, convert-to-order and delete. */
const EXPORT_COLUMNS = [
  { label: "Quotation #", value: (q) => q.quotationNumber },
  { label: "Date", value: (q) => q.quotationDate },
  { label: "Customer", value: (q) => q.customerName },
  { label: "Mobile", value: (q) => q.customerMobile },
  { label: "Email", value: (q) => q.customerEmail },
  { label: "Company", value: (q) => q.customerCompany },
  { label: "Invoice (₹)", value: (q) => q.invoiceValue },
  { label: "Packages", value: (q) => q.noOfPackages },
  { label: "Status", value: (q) => q.status },
  { label: "Converted", value: (q) => (q.converted ? "Yes" : "No") },
  { label: "Order ID", value: (q) => q.orderId },
  { label: "Valid until", value: (q) => q.validUntil },
];

export function BulkQuotationsTable({ result, query, canEdit, canDelete }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  // React Compiler compares closed-over fields on every render. pending is null until a row action is chosen.
  const pendingRef = useRef(null);
  useEffect(() => {
    pendingRef.current = pending;
  });
  const rows = Array.isArray(result?.rows) ? result.rows.filter((q) => q && q.id != null) : [];

  async function confirm() {
    const action = pendingRef.current;
    if (!action?.row?.id) return;
    setBusy(true);
    const res = action.kind === "delete" ? await deleteBulkQuotationAction(action.row.id) : await convertBulkQuotationAction(action.row.id);
    setBusy(false);
    setPending(null);
    notify({ message: res.ok ? res.data?.message ?? "Done." : res.message, tone: res.ok ? "success" : "error" });
    if (res.ok) router.refresh();
  }

  // The table's columns: the grid (tablet / desktop) and the quick view of the phone cards.
  const qvColumns = [
                {
                  key: "number",
                  label: "Quotation #",
                  render: (q) => (
                    <Link href={`/admin/bulk-orders/quotations/${q.id}`} className="font-mono text-xs text-brand-700 hover:underline">
                      {q.quotationNumber}
                    </Link>
                  ),
                },
                { key: "date", label: "Date", render: (q) => <span className="text-xs">{formatDate(q.quotationDate)}</span> },
                { key: "customer", label: "Customer", render: (q) => <span className="font-medium text-ink">{q.customerName || "—"}</span> },
                { key: "mobile", label: "Mobile", render: (q) => q.customerMobile || "—" },
                { key: "email", label: "Email", render: (q) => q.customerEmail || "—" },
                { key: "company", label: "Company", render: (q) => q.customerCompany || "—" },
                { key: "invoice", label: "Invoice", align: "right", render: (q) => inr(q.invoiceValue) },
                { key: "packages", label: "Packages", align: "right", render: (q) => q.noOfPackages },
                { key: "status", label: "Status", render: (q) => <StatusBadge status={q.status} /> },
                {
                  key: "converted",
                  label: "Converted",
                  render: (q) =>
                    q.converted ? (
                      q.orderId ? (
                        <Link href={`/admin/bulk-orders/orders/${encodeURIComponent(q.orderId)}`} className="text-brand-700 hover:underline">
                          {q.orderId}
                        </Link>
                      ) : (
                        <Badge tone="success">Converted</Badge>
                      )
                    ) : (
                      <Badge tone="neutral">No</Badge>
                    ),
                },
                { key: "valid", label: "Valid Until", render: (q) => <span className="text-xs">{q.validUntil ? formatDate(q.validUntil) : "—"}</span> },
                {
                  key: "actions",
                  label: "Actions",
                  width: 132,
                  render: (q) => (
                    <div className="flex gap-1">
                      <Link href={`/admin/bulk-orders/quotations/${q.id}`} className={buttonClasses({ size: "icon-sm", variant: "ghost" })} aria-label={`View ${q.quotationNumber}`}>
                        <Eye className="size-4" aria-hidden />
                      </Link>
                      {canEdit && !q.converted && (
                        <Button size="icon-sm" variant="ghost" onClick={() => setPending({ kind: "convert", row: q })} aria-label={`Convert ${q.quotationNumber} to order`}>
                          <Repeat className="size-4" aria-hidden />
                        </Button>
                      )}
                      {canDelete && !q.converted && (
                        <Button size="icon-sm" variant="ghost" onClick={() => setPending({ kind: "delete", row: q })} aria-label={`Delete ${q.quotationNumber}`}>
                          <Trash2 className="size-4 text-danger-ink" aria-hidden />
                        </Button>
                      )}
                    </div>
                  ),
                },
              ];

  return (
    <Card>
      <CardHeader title="Quotations" actions={<ExportButton name="bulk-quotations" columns={EXPORT_COLUMNS} load={() => exportBulkQuotationsAction(query)} />} />
      {rows.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-ink-muted">No quotations match the filters.</p>
      ) : (
        <>
          <div className="hidden md:block">
            <GridTable
              rows={rows}
              rowKey="id"
              columns={qvColumns}
            />
          </div>

          <div className="space-y-3 p-3 md:hidden" data-qv-list="bulk-quotations">
          <CardsQuickView listId="bulk-quotations" columns={qvColumns} rows={rows} />
            {rows.map((q, qvI) => (
              <div data-qv-index={qvI} key={q.id} className="cursor-pointer active:bg-surface-muted space-y-2.5 rounded-lg border border-line p-3 text-small">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link href={`/admin/bulk-orders/quotations/${q.id}`} className="font-mono text-xs font-semibold text-brand-700 hover:underline">{q.quotationNumber}</Link>
                    <p className="mt-0.5 font-medium text-ink">{q.customerName || "—"}</p>
                  </div>
                  <StatusBadge status={q.status} />
                </div>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
                  <div><dt className="text-micro font-medium tracking-wide text-ink-muted uppercase">Date</dt><dd className="text-ink">{formatDate(q.quotationDate)}</dd></div>
                  <div><dt className="text-micro font-medium tracking-wide text-ink-muted uppercase">Mobile</dt><dd className="text-ink">{q.customerMobile || "—"}</dd></div>
                  <div><dt className="text-micro font-medium tracking-wide text-ink-muted uppercase">Email</dt><dd className="truncate text-ink">{q.customerEmail || "—"}</dd></div>
                  <div><dt className="text-micro font-medium tracking-wide text-ink-muted uppercase">Company</dt><dd className="truncate text-ink">{q.customerCompany || "—"}</dd></div>
                  <div><dt className="text-micro font-medium tracking-wide text-ink-muted uppercase">Invoice</dt><dd className="text-ink tabular">{inr(q.invoiceValue)}</dd></div>
                  <div><dt className="text-micro font-medium tracking-wide text-ink-muted uppercase">Packages</dt><dd className="text-ink tabular">{q.noOfPackages}</dd></div>
                  <div>
                    <dt className="text-micro font-medium tracking-wide text-ink-muted uppercase">Converted</dt>
                    <dd>
                      {q.converted ? (
                        q.orderId ? (
                          <Link href={`/admin/bulk-orders/orders/${encodeURIComponent(q.orderId)}`} className="text-brand-700 hover:underline">{q.orderId}</Link>
                        ) : (
                          <Badge tone="success">Converted</Badge>
                        )
                      ) : (
                        <Badge tone="neutral">No</Badge>
                      )}
                    </dd>
                  </div>
                  <div><dt className="text-micro font-medium tracking-wide text-ink-muted uppercase">Valid Until</dt><dd className="text-ink">{q.validUntil ? formatDate(q.validUntil) : "—"}</dd></div>
                </dl>
                <div className="flex gap-1 border-t border-line pt-2">
                  <Link href={`/admin/bulk-orders/quotations/${q.id}`} className={buttonClasses({ size: "icon-sm", variant: "ghost" })} aria-label={`View ${q.quotationNumber}`}>
                    <Eye className="size-4" aria-hidden />
                  </Link>
                  {canEdit && !q.converted && (
                    <Button size="icon-sm" variant="ghost" onClick={() => setPending({ kind: "convert", row: q })} aria-label={`Convert ${q.quotationNumber} to order`}>
                      <Repeat className="size-4" aria-hidden />
                    </Button>
                  )}
                  {canDelete && !q.converted && (
                    <Button size="icon-sm" variant="ghost" onClick={() => setPending({ kind: "delete", row: q })} aria-label={`Delete ${q.quotationNumber}`}>
                      <Trash2 className="size-4 text-danger-ink" aria-hidden />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
      <BulkPager result={result} query={query} />
      <ConfirmDialog
        open={Boolean(pending)}
        onClose={() => setPending(null)}
        onConfirm={confirm}
        loading={busy}
        tone={pending?.kind === "delete" ? "danger" : "primary"}
        title={pending?.kind === "delete" ? `Delete quotation ${pending?.row.quotationNumber}?` : `Convert ${pending?.row.quotationNumber ?? ""} to an order?`}
        description={
          pending?.kind === "delete"
            ? "The quotation, its items and packages are removed."
            : "A Shiprocket Cargo order is created from this quotation with its saved courier partner and mode."
        }
        confirmLabel={pending?.kind === "delete" ? "Delete" : "Convert"}
      />
    </Card>
  );
}
