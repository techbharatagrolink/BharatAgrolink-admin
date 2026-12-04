import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Notice, PageHeader } from "@/components/ui/page";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { formatDateTime, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { duration } from "./action-panels";

/*
 * The sub-orders behind one card of the SLA board (API opsSlaItems):
 *   stage  every sub-order waiting in that stage now (late first)
 *   kpi    every sub-order counted in the KPI for the dates, missed first; ?show=miss|hit|pending filters
 * Used by /admin/operations/team/records and /admin/my-orders/records.
 */

const RESULT = {
  miss: { tone: "danger", label: "Missed" },
  hit: { tone: "success", label: "On time" },
  pending: { tone: "info", label: "In progress" },
  late: { tone: "danger", label: "Late" },
  near: { tone: "warning", label: "Due soon" },
  ok: { tone: "neutral", label: "Within limit" },
};
const MODE = { cod: "COD", partial: "Partial", prepaid: "Prepaid" };

/** The timestamp columns that explain each card. */
const TIMES = {
  booking: [["placed", "Paid / placed"]],
  pickup: [["booked", "Booked"]],
  transit: [["picked", "Picked up"]],
  delivery: [["ofd", "Out for delivery"]],
  ndr: [["ofd", "Out for delivery"]],
  call: [["delivered", "Delivered"]],
  booked_4h_pct: [["placed", "Placed"], ["booked", "Booked"]],
  same_day_process_pct: [["placed", "Placed"], ["booked", "Booked"]],
  delivery_call_24h_pct: [["delivered", "Delivered"], ["called", "Called / remark"]],
  ndr_resolution_pct: [["ofd", "Out for delivery"], ["delivered", "Delivered"], ["rto", "Returned"]],
  confirmation_pct: [["placed", "Placed"]],
  dispatch_24h_pct: [["booked", "Booked"], ["picked", "Picked up"]],
  dispatch_48h_pct: [["booked", "Booked"], ["picked", "Picked up"]],
  ofd_success_pct: [["ofd", "Out for delivery"], ["delivered", "Delivered"]],
  edd_accuracy_pct: [["booked", "Booked"], ["delivered", "Delivered"]],
  rto_pct: [["picked", "Picked up"], ["delivered", "Delivered"], ["rto", "Returned"]],
};

/** basePath = the board's page (records live at basePath/records); query = its filters (from, to, person). */
/** allowExport: canExport(user) (the rows are handed to the browser for the CSV). */
export function SlaRecords({ data, error, basePath, query, show = "", person = false, allowExport = false }) {
  const back = `${basePath}?${new URLSearchParams(query)}`;
  const header = (
    <PageHeader
      title={data?.title?.replace(/ %$/, "") ?? "Records"}
      description={data ? `${data.explain}${data.kind === "kpi" ? ` · ${query.from} to ${query.to}` : ""}` : null}
      actions={
        <Link href={back} className="inline-flex items-center gap-1.5 text-small font-medium text-brand-700 hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Back to the dashboard
        </Link>
      }
    />
  );
  if (!data) return (<>{header}<Notice tone="warning">{error ?? "Unknown card."}</Notice></>);

  const tabs =
    data.kind === "kpi"
      ? [
          { id: "", label: "All", n: data.total },
          { id: "miss", label: data.lowerIsBetter ? "Returned" : "Missed", n: data.counts.miss },
          { id: "hit", label: data.lowerIsBetter ? "Delivered" : "On time", n: data.counts.hit },
          ...(data.counts.pending ? [{ id: "pending", label: "In progress", n: data.counts.pending }] : []),
        ]
      : [
          { id: "", label: "All waiting", n: data.total },
          { id: "late", label: "Late", n: data.rows.filter((r) => r.result === "late").length },
          { id: "near", label: "Due soon", n: data.rows.filter((r) => r.result === "near").length },
        ];
  const rows = show ? data.rows.filter((r) => r.result === show) : data.rows;
  const times = TIMES[data.id] ?? [];
  const result = (r) => {
    const meta = data.lowerIsBetter ? { miss: { tone: "danger", label: "Returned" }, hit: { tone: "success", label: "Delivered" } }[r.result] : RESULT[r.result];
    return <Badge tone={meta?.tone ?? "neutral"}>{meta?.label ?? r.result}</Badge>;
  };

  return (
    <>
      {header}
      {data.kind === "kpi" && data.total ? (
        <p className="mb-3 text-small text-ink-soft">
          <span className="text-lg font-bold tabular text-ink">{Math.round(((data.lowerIsBetter ? data.counts.miss : data.counts.hit) / Math.max(1, data.counts.hit + data.counts.miss)) * 1000) / 10}%</span>{" "}
          ({data.lowerIsBetter ? data.counts.miss : data.counts.hit} of {data.counts.hit + data.counts.miss}
          {data.counts.pending ? `, ${data.counts.pending} still in progress` : ""}) · target {data.lowerIsBetter ? "at most " : ""}
          {data.target}%
        </p>
      ) : null}
      <div className="mb-3 flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <Link
            key={t.id || "all"}
            href={`${basePath}/records?${new URLSearchParams({ ...query, kind: data.kind, id: data.id, ...(t.id ? { show: t.id } : {}) })}`}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition",
              show === t.id ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line text-ink-soft hover:border-line-strong",
            )}
          >
            {t.label}
            <span className="rounded-full bg-neutral-bg px-1.5 tabular text-neutral-ink">{t.n}</span>
          </Link>
        ))}
      </div>
      <Card>
        <MiniTable
          empty={data.kind === "stage" ? "Nothing is waiting in this stage right now." : "No orders in this list for these dates."}
          exportName={allowExport ? `${data.id}-${query.from ?? ""}-${query.to ?? ""}` : undefined}
          columns={[
            { key: "result", label: "Result", render: result },
            {
              key: "orderId",
              label: "Order",
              render: (r) => (
                <span>
                  <Link href={r.href} className="font-mono text-xs text-brand-700 hover:underline">{r.orderId}</Link>
                  <span className="block text-[11px] text-ink-muted">{r.invoice}</span>
                </span>
              ),
            },
            {
              key: "customer",
              label: "Customer · product",
              render: (r) => (
                <span className="block max-w-60">
                  <span className="block truncate text-xs text-ink">{r.customer || "—"}</span>
                  <span className="block truncate text-xs text-ink-muted" title={r.product}>{r.product}</span>
                </span>
              ),
            },
            {
              key: "seller",
              label: "Seller",
              render: (r) => (r.sellerId ? <Link href={`/admin/vendors/${encodeURIComponent(r.sellerId)}`} className="block max-w-44 truncate text-xs text-brand-700 hover:underline" title={r.seller}>{r.seller}</Link> : <span className="text-xs">{r.seller || "—"}</span>),
            },
            { key: "paymentMode", label: "Payment", render: (r) => <span className="text-xs">{MODE[r.paymentMode] ?? r.paymentMode} · {formatINR(r.value)}</span> },
            ...times.map(([key, label]) => ({ key, label, render: (r) => <span className="whitespace-nowrap text-xs">{r[key] ? formatDateTime(r[key]) : "—"}</span> })),
            ...(data.kind === "stage"
              ? [
                  { key: "waitedHours", label: "Waiting", align: "right", render: (r) => <span className="text-xs tabular">{duration(r.waitedHours)}</span> },
                  { key: "overdueHours", label: "Late by", align: "right", render: (r) => (r.overdueHours ? <span className="text-xs font-semibold tabular text-danger-ink">{duration(r.overdueHours)}</span> : <span className="text-xs text-ink-muted">·</span>) },
                ]
              : []),
            { key: "courier", label: "Courier", render: (r) => <span className="text-xs">{r.courier ?? "—"}{r.awb ? <span className="block font-mono text-[11px] text-ink-muted">{r.awb}</span> : null}</span> },
            ...(person ? [] : [{ key: "owner", label: "Ops owner", render: (r) => <span className={cn("text-xs", r.owner === "Unassigned" && "text-ink-muted")}>{r.owner}</span> }]),
          ]}
          exportColumns={[
            ["result", "Result"],
            ["orderId", "Order"],
            ["invoice", "Invoice"],
            ["customer", "Customer"],
            ["product", "Product"],
            ["seller", "Seller"],
            ["paymentMode", "Payment"],
            ["value", "Value"],
            ...times,
            ["courier", "Courier"],
            ["awb", "AWB"],
            ["owner", "Ops owner"],
          ].map(([key, label]) => ({ label, value: (row) => row[key] ?? "" }))}
          rows={rows}
        />
      </Card>
      {data.total > data.rows.length ? <p className="mt-2 text-xs text-ink-muted">Showing the first {data.rows.length} of {data.total}.</p> : null}
    </>
  );
}
