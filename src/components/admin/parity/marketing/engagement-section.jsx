"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, Download, Eye, FileSpreadsheet, FileText, MessageCircle, RefreshCw, ShoppingCart, SlidersHorizontal } from "lucide-react";
import { exportEngagementAction } from "@/lib/actions/admin/parity/marketing";
import { useCanExport } from "@/components/admin/shell/admin-user";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { Popover } from "@/components/ui/popover";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { downloadXlsx } from "@/lib/csv";
import { csvText, downloadText, formatStamp, todayIso } from "./format";
import { WhatsAppDialog } from "./whatsapp-dialog";
import { SmartSearchField } from "@/components/ui/smart-search-field";

const PAGE_SIZES = ["10", "20", "50", "100"];
const USER_TYPES = [
  { value: "registered", label: "Registered Users" },
  { value: "guest", label: "Guest Users" },
];
const CART_TYPES = [
  { value: "1", label: "Tracking Cart" },
  { value: "0", label: "Checkout Cart" },
];
const CART_STATUSES = [
  { value: "abandoned", label: "Abandoned" },
  { value: "ordered", label: "Ordered" },
];
const STATUS = {
  abandoned: { label: "Abandoned", tone: "warning" },
  ordered: { label: "Ordered", tone: "success" },
  in_cart: { label: "In cart", tone: "info" },
};
const COLUMN_FILTERS = ["phone", "fullname", "productName", "country", "region", "city"];

const na = <span className="text-ink-muted">N/A</span>;
const stamp = (v) => (v ? formatStamp(v) : "N/A");
const region = (r) => (r.country === "IN" && r.region ? r.region : null);
const showCell = (column, row) => (column.render ? column.render(row) : (row[column.key] ?? na));
/** Website / App / Website + App, from the customer's analytics events for that product (guests and old rows: N/A). */
const platformCell = (r) => (r.platform ? <Badge tone={r.platform === "Website" ? "neutral" : "info"}>{r.platform}</Badge> : na);
/** A customer's cart line: ordered later, still in cart (under an hour), or abandoned. */
const statusCell = (r) => (STATUS[r.status] ? <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge> : na);

const SHARED = [
  { key: "id", label: "ID", sort: "id" },
  { key: "phone", label: "Phone", sort: "phone", filter: true, render: (r) => (r.guest ? na : r.phone || na) },
  {
    key: "fullname",
    label: "Customer Name",
    sort: "fullname",
    filter: true,
    render: (r) => (r.guest ? <Badge tone="neutral">Guest</Badge> : r.fullname || <Badge tone="success">Registered User</Badge>),
  },
  { key: "country", label: "Country", sort: "country", filter: true, render: (r) => r.country || na },
  { key: "region", label: "Region", sort: "region", filter: true, render: (r) => region(r) ?? na },
  { key: "city", label: "City", sort: "city", filter: true, render: (r) => r.city || na },
  { key: "productName", label: "Product Name", sort: "productName", filter: true, wide: true, wrap: true },
  { key: "platform", label: "Platform", render: platformCell },
];

const COLUMNS = {
  cart: [
    ...SHARED,
    { key: "qty", label: "Qty", sort: "qty", align: "center" },
    {
      key: "type",
      label: "Type",
      sort: "type",
      render: (r) => <span className={cn("font-semibold", r.tracking ? "text-[#10A350]" : "text-[#0d8a42]")}>{r.tracking ? "Tracking Cart" : "Checkout Cart"}</span>,
    },
    { key: "status", label: "Status", render: statusCell },
    { key: "createdAt", label: "Created At", sort: "createdAt", render: (r) => stamp(r.createdAt) },
  ],
  viewed: [
    ...SHARED,
    { key: "views", label: "Views", sort: "views", align: "center", render: (r) => <Badge tone="info">{r.views}</Badge> },
    { key: "viewedAt", label: "First Viewed", sort: "viewedAt", render: (r) => stamp(r.viewedAt) },
    { key: "lastViewedAt", label: "Last Viewed", sort: "lastViewedAt", render: (r) => stamp(r.lastViewedAt) },
  ],
};

const CSV = {
  cart: {
    file: "cart_tracking",
    headers: ["ID", "User ID", "Phone", "Customer Name", "Country", "Region", "City", "Product Name", "Platform", "Quantity", "Type", "Status", "Created At"],
    row: (r) => [r.id, r.userId ?? "", r.guest ? "" : r.phone ?? "", r.guest ? "Guest" : r.fullname ?? "", r.country ?? "", region(r) ?? "", r.city ?? "", r.productName ?? "", r.platform ?? "", r.qty, r.tracking ? "Tracking Cart" : "Checkout Cart", STATUS[r.status]?.label ?? "", stamp(r.createdAt)],
  },
  viewed: {
    file: "recently_viewed_products",
    headers: ["ID", "User ID", "Phone", "Customer Name", "Country", "Region", "City", "Product Name", "Platform", "Views", "First Viewed", "Last Viewed"],
    row: (r) => [r.id, r.userId ?? "", r.guest ? "" : r.phone ?? "", r.guest ? "Guest" : r.fullname ?? "", r.country ?? "", region(r) ?? "", r.city ?? "", r.productName ?? "", r.platform ?? "", r.views, stamp(r.viewedAt), stamp(r.lastViewedAt)],
  },
};

/**
 * One grid of engagement_panel.php (cart tracking or recently viewed). Paging,
 * sorting and filters run on the server and live in the URL under `prefix`.
 */
export function EngagementSection({ kind, prefix, data, filters, canSend }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { notify } = useToast();
  const canExport = useCanExport();
  const [quick, setQuick] = useState(filters.q ?? "");
  const [columnFilters, setColumnFilters] = useState(() => Object.fromEntries(COLUMN_FILTERS.map((k) => [k, filters[`f_${k}`] ?? ""])));
  const [showFilters, setShowFilters] = useState(COLUMN_FILTERS.some((k) => filters[`f_${k}`]));
  // Phones: user type / cart type (or date) fold behind a Filters button.
  const [phoneFilters, setPhoneFilters] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [messageRow, setMessageRow] = useState(null);
  const columns = COLUMNS[kind];
  const cart = kind === "cart";

  function go(changes) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value == null || value === "") params.delete(`${prefix}${key}`);
      else params.set(`${prefix}${key}`, String(value));
    }
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function sortBy(key) {
    if (filters.sort === key) go({ sort: key, dir: filters.dir === "asc" ? "desc" : "asc", page: null });
    else go({ sort: key, dir: "asc", page: null });
  }

  function applyColumnFilters(e) {
    e.preventDefault();
    go({ ...Object.fromEntries(COLUMN_FILTERS.map((k) => [`f_${k}`, columnFilters[k].trim()])), page: null });
  }

  function refresh() {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 600);
  }

  async function runExport(format = "csv") {
    setExporting(true);
    const result = await exportEngagementAction(kind, filters);
    setExporting(false);
    if (!result.ok) return notify({ title: "Export failed", message: result.message, tone: "error" });
    if (!result.data.rows.length) return notify({ message: "No data to export.", tone: "info" });
    const spec = CSV[kind];
    const dataRows = result.data.rows.map(spec.row);
    if (format === "xlsx") {
      await downloadXlsx(`${spec.file}_${todayIso()}.xlsx`, spec.headers, dataRows);
    } else {
      downloadText(`${spec.file}_${todayIso()}.csv`, csvText(spec.headers, dataRows));
    }
    notify({ message: `Exported ${formatNumber(result.data.rows.length)} rows (${format.toUpperCase()}).`, tone: "success" });
  }

  const start = (data.page - 1) * data.pageSize;
  const Icon = cart ? ShoppingCart : Eye;
  const sortValue = filters.sort && filters.dir ? `${filters.sort}:${filters.dir}` : "";
  const sortOptions = columns.flatMap((c) => [
    { value: `${c.sort}:asc`, label: `${c.label} ↑` },
    { value: `${c.sort}:desc`, label: `${c.label} ↓` },
  ]);

  function onMobileSort(value) {
    if (!value) go({ sort: null, dir: null, page: null });
    else {
      const [sort, dir] = value.split(":");
      go({ sort, dir, page: null });
    }
  }

  function messageButton(row) {
    return (
      <Button size="icon-sm" variant="ghost" className="text-[#25d366]" onClick={() => setMessageRow(row)} aria-label={`Send WhatsApp message about ${row.productName ?? "this product"}`} title="Send WhatsApp Message">
        <MessageCircle className="size-4" aria-hidden />
      </Button>
    );
  }

  function filterInput(column) {
    return (
      <Input
        value={columnFilters[column.key]}
        onChange={(e) => setColumnFilters((f) => ({ ...f, [column.key]: e.target.value }))}
        placeholder="Filter…"
        aria-label={`Filter ${column.label}`}
        className="h-7 w-full min-w-20 text-xs font-normal"
      />
    );
  }

  return (
    <Card id={cart ? "engagement-cart" : "engagement-viewed"} className="scroll-mt-24 overflow-hidden">
      <div className={cn("flex flex-wrap items-center justify-between gap-2 rounded-t-xl px-4 py-3 text-white", cart ? "bg-[#10A350]" : "bg-[#0d8a42]")}>
        <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
          <Icon className="size-4" aria-hidden />
          {cart ? "User Cart Tracking" : "User Recently Viewed Products"}
        </h2>
        <p className="text-xs opacity-90">
          {cart
            ? `${formatNumber(data.stats.totalItems)} items · ${formatNumber(data.stats.activeCarts)} carts`
            : `${formatNumber(data.stats.totalViews)} views · ${formatNumber(data.stats.uniqueViewers)} viewers`}
        </p>
      </div>

      <div className={cn("grid grid-cols-[minmax(0,1fr)_auto_auto_auto] gap-2 border-b border-line p-3", cart ? "sm:grid-cols-[1fr_1fr_1fr_1fr_auto_auto]" : "sm:grid-cols-[1fr_1fr_1fr_auto_auto]")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            go({ q: quick.trim(), page: null });
          }}
        >
          <SmartSearchField value={quick} onChange={(e) => setQuick(e.target.value)} onBlur={() => quick.trim() !== (filters.q ?? "") && go({ q: quick.trim(), page: null })} placeholder="Quick search..." aria-label="Quick search" />
        </form>
        <button
          type="button"
          onClick={() => setPhoneFilters((v) => !v)}
          aria-expanded={phoneFilters}
          aria-label="Filters"
          className={cn(
            "relative flex size-9 items-center justify-center rounded-md border transition-colors sm:hidden",
            phoneFilters ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line-strong bg-surface text-ink hover:bg-surface-muted",
          )}
        >
          <SlidersHorizontal className="size-4" aria-hidden />
          {[filters.userType, ...(cart ? [filters.type, filters.status] : [filters.date])].filter(Boolean).length > 0 && (
            <span className="absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full bg-brand-600 text-micro font-semibold text-brand-fg">
              {[filters.userType, ...(cart ? [filters.type, filters.status] : [filters.date])].filter(Boolean).length}
            </span>
          )}
        </button>
        <div className={cn("col-span-4 grid grid-cols-2 gap-2 max-sm:order-last sm:contents", phoneFilters ? "ui-pop" : "max-sm:hidden")}>
        <Select value={filters.userType ?? ""} onChange={(e) => go({ userType: e.target.value, page: null })} placeholder="All Users" options={USER_TYPES} aria-label="User type" />
        {cart ? (
          <>
            <Select value={filters.type ?? ""} onChange={(e) => go({ type: e.target.value, page: null })} placeholder="All Types" options={CART_TYPES} aria-label="Cart type" />
            <Select value={filters.status ?? ""} onChange={(e) => go({ status: e.target.value, page: null })} placeholder="All Statuses" options={CART_STATUSES} aria-label="Cart status" />
          </>
        ) : (
          <Input type="date" value={filters.date ?? ""} onChange={(e) => go({ date: e.target.value, page: null })} aria-label="Filter by date" />
        )}
        </div>
        <Button variant="primary" onClick={refresh} loading={refreshing} aria-label="Refresh" className="max-sm:w-9 max-sm:px-0">
          {!refreshing && <RefreshCw className="size-4" aria-hidden />}
          <span className="max-sm:sr-only">Refresh</span>
        </Button>
        {canExport && (
          <Popover
            panelClassName="w-40"
            trigger={({ toggle, props }) => (
              <Button variant="primary" onClick={toggle} loading={exporting} title="Export options" aria-label="Export options" className="max-sm:w-9 max-sm:px-0" {...props}>
                <Download className="size-4" aria-hidden />
              </Button>
            )}
          >
            <ul className="py-1">
              <li>
                <button
                  type="button"
                  data-close
                  onClick={() => runExport("csv")}
                  className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm text-ink hover:bg-surface-muted"
                >
                  <FileText className="size-4 text-ink-muted" /> CSV (.csv)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  data-close
                  onClick={() => runExport("xlsx")}
                  className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm text-ink hover:bg-surface-muted"
                >
                  <FileSpreadsheet className="size-4 text-success-ink" /> Excel (.xlsx)
                </button>
              </li>
            </ul>
          </Popover>
        )}
      </div>

      <div className="flex justify-end px-3 pt-2">
        <Button size="xs" variant={showFilters ? "primary" : "ghost"} onClick={() => setShowFilters((v) => !v)} aria-pressed={showFilters}>
          Column filters
        </Button>
      </div>

      <form onSubmit={applyColumnFilters} className="min-w-0">
        {showFilters && (
          <div className="grid grid-cols-2 gap-2 border-b border-line px-3 py-2 md:hidden">
            {columns.filter((c) => c.filter).map((c) => (
              <label key={c.key} className="min-w-0 space-y-1">
                <span className="text-micro font-medium tracking-wide text-ink-muted uppercase">{c.label}</span>
                {filterInput(c)}
              </label>
            ))}
            <div className="col-span-2">
              <Button size="xs" type="submit" variant="outline">Apply</Button>
            </div>
          </div>
        )}

        <div className="hidden max-h-[70vh] overflow-auto scrollbar-thin md:block">
          <table className="w-full min-w-max border-separate border-spacing-0 text-left text-small">
            <caption className="sr-only">{cart ? "User cart tracking" : "User recently viewed products"}</caption>
            <thead>
              <tr>
                {columns.map((c, index) => (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={filters.sort === c.sort ? (filters.dir === "asc" ? "ascending" : "descending") : undefined}
                    className={cn(
                      "sticky top-0 z-10 border-b border-line bg-surface-muted px-3 py-2.5 text-xs font-semibold whitespace-nowrap text-ink-muted",
                      index === 0 && "left-0 z-20",
                      c.align === "center" && "text-center",
                    )}
                  >
                    <button type="button" onClick={() => sortBy(c.sort)} className={cn("inline-flex items-center gap-1 hover:text-ink", filters.sort === c.sort && "text-ink")}>
                      {c.label}
                      {filters.sort === c.sort ? (filters.dir === "asc" ? <ArrowUp className="size-3.5" aria-label="ascending" /> : <ArrowDown className="size-3.5" aria-label="descending" />) : <ArrowUpDown className="size-3.5" aria-hidden />}
                    </button>
                  </th>
                ))}
                <th scope="col" className="sticky top-0 z-10 border-b border-line bg-surface-muted px-3 py-2.5 text-center text-xs font-semibold whitespace-nowrap text-ink-muted">
                  Action
                </th>
              </tr>
              {showFilters && (
                <tr>
                  {columns.map((c) => (
                    <th key={c.key} className="border-b border-line bg-surface px-3 py-2">
                      {c.filter ? filterInput(c) : null}
                    </th>
                  ))}
                  <th className="border-b border-line bg-surface px-3 py-2">
                    <Button size="xs" type="submit" variant="outline">Apply</Button>
                  </th>
                </tr>
              )}
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.id} className="group hover:bg-surface-muted">
                  {columns.map((c, index) => (
                    <td
                      key={c.key}
                      className={cn(
                        "border-b border-line px-3 py-2 align-middle text-ink-soft group-hover:bg-surface-muted",
                        index === 0 && "sticky left-0 z-[1] bg-surface",
                        c.align === "center" && "text-center",
                      )}
                      style={c.wide ? { minWidth: "13rem", maxWidth: "20rem" } : { maxWidth: 320 }}
                    >
                      <div className={cn("min-w-0", c.wide ? "whitespace-normal break-words" : "truncate")}>{showCell(c, r)}</div>
                    </td>
                  ))}
                  <td className="border-b border-line px-3 py-2 text-center group-hover:bg-surface-muted">{messageButton(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </form>

      <div className="md:hidden">
        {data.rows.length > 0 && (
          <div className="flex items-center gap-3 border-b border-line bg-surface-muted px-3 py-2">
            <Select aria-label="Sort by" className="ml-auto w-auto max-w-[70%]" value={sortValue} options={sortOptions} placeholder="Sort: default" onChange={(e) => onMobileSort(e.target.value)} />
          </div>
        )}
        <ul className="divide-y divide-line">
          {data.rows.map((r) => {
            const [lead, ...rest] = columns;
            return (
              <li key={r.id} className="px-3 py-3">
                <div className="flex items-start gap-2.5">
                  <div className="min-w-0 flex-1 text-sm">
                    {lead && <div className="font-medium break-words text-ink">{showCell(lead, r)}</div>}
                  </div>
                  <div className="-mt-1 -mr-1 shrink-0">{messageButton(r)}</div>
                </div>
                {rest.length > 0 && (
                  <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2.5 text-small">
                    {rest.map((c) => (
                      <div key={c.key} className={cn("min-w-0", c.wrap && "col-span-2")}>
                        <dt className="text-micro font-medium tracking-wide text-ink-muted uppercase">{c.label}</dt>
                        <dd className="mt-0.5 min-w-0 break-words text-ink-soft">{showCell(c, r)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      {!data.rows.length && <EmptyState title="No rows to show." description="Try changing the search or filters." />}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-xs text-ink-muted">
        <label className="flex items-center gap-2">
          Page Size:
          <Select value={String(data.pageSize)} onChange={(e) => go({ pageSize: e.target.value, page: null })} options={PAGE_SIZES} className="w-20" aria-label="Page size" />
        </label>
        <span>{data.total ? `${formatNumber(start + 1)} to ${formatNumber(start + data.rows.length)} of ${formatNumber(data.total)}` : "0 rows"}</span>
        <div className="flex items-center gap-1">
          <Button size="xs" variant="ghost" disabled={data.page <= 1} onClick={() => go({ page: null })}>First</Button>
          <Button size="xs" variant="ghost" disabled={data.page <= 1} onClick={() => go({ page: data.page - 1 })}>Previous</Button>
          <span className="px-1">Page {data.page} of {data.pageCount}</span>
          <Button size="xs" variant="ghost" disabled={data.page >= data.pageCount} onClick={() => go({ page: data.page + 1 })}>Next</Button>
          <Button size="xs" variant="ghost" disabled={data.page >= data.pageCount} onClick={() => go({ page: data.pageCount })}>Last</Button>
        </div>
      </div>

      {messageRow ? <WhatsAppDialog kind={kind} row={messageRow} canSend={canSend} onClose={() => setMessageRow(null)} /> : null}
    </Card>
  );
}
