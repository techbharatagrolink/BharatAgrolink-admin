"use client";

import { useState } from "react";
import Link from "next/link";

import { AlertTriangle, Clock, MessageSquare } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { StatusDot } from "./status-dot-select";
import { formatDate, formatDateTime, formatINR, formatNumber, formatPercent, maskMobile } from "@/lib/format";
import { cn } from "@/lib/utils";
import { summarizeValue } from "@/lib/format-structured";
import { OrderProgress, orderStage } from "./order-progress";
import { StatusTimes } from "./status-times";

/** Orders with products in different statuses: the other statuses under the badge ("+1 In Transit"). */
function LineMix({ lines, status }) {
  const counts = new Map();
  for (const line of Array.isArray(lines) ? lines : []) {
    const s = String(line?.status || "Placed");
    if (s.toLowerCase() !== String(status ?? "").toLowerCase()) counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  if (!counts.size) return null;
  return (
    <span className="mt-1 block text-micro leading-snug font-medium text-warning-ink" title="Other products in this order">
      {[...counts].map(([s, n]) => `+${n} ${s}`).join(" · ")}
    </span>
  );
}

function hrefToken(value) {
  const text = String(value ?? "");
  // A stored path or absolute URL is already an address. Encoding it turns
  // "/admin/orders/BAO 1" into a relative slug and the card route swallows it.
  if (text.startsWith("/") || /^https?:\/\//i.test(text)) return text;
  return encodeURIComponent(text);
}

export function resolveHref(pattern, row) {
  if (!pattern) return null;
  let missing = false;
  const href = pattern.replace(/\{(\w+)\}/g, (_, key) => {
    const value = row[key];
    if (value == null || value === "") missing = true;
    return hrefToken(value);
  });
  return missing ? null : href;
}

export function formatCellValue(column, row) {
  const value = row[column.key];
  switch (column.type) {
    case "currency":
      return formatINR(value);
    case "number":
      return formatNumber(value);
    case "percent":
    case "takeRate":
      return formatPercent(value);
    case "contributionMargin":
      return formatINR(value);
    case "services": {
      const list = Array.isArray(value) ? value : (typeof value === "string" && value ? value.split(", ") : []);
      return list.map((item) => (typeof item === "string" ? item : item?.name || "")).join(", ");
    }
    case "weightVariance": {
      const v = Number(row.varianceKg ?? 0);
      const pct = Number(row.variancePct ?? 0);
      const sign = v > 0 ? "+" : "";
      return `${sign}${v.toFixed(2)} kg (${sign}${pct.toFixed(1)}%)`;
    }
    case "suggestedWeight": {
      const s = Number(row.suggestedWeightKg ?? 0);
      return s >= 1 ? `${s.toFixed(2)} kg` : `${Math.round(s * 1000)}g`;
    }
    case "date":
      return formatDate(value);
    case "datetime":
      return formatDateTime(value);
    case "boolean":
      return value ? "Yes" : "No";
    case "mobile":
      return maskMobile(value);
    case "status":
      return value == null || value === "" ? "—" : (column.labels?.[value] ?? String(value).replace(/_/g, " "));
    case "image":
      return value ? String(value) : "";
    case "journey":
      return orderStage(row[column.statusKey || "status"], row.lines)?.label ?? "—";
    case "lineStatus": {
      const lines = Array.isArray(row.lines) ? row.lines : [];
      const summary = value == null || value === "" ? "" : String(value);
      const detail = lines.map((line) => `${line.productName || "Item"} (${line.invoiceNumber || "no invoice"}): ${line.status}`).join("; ");
      return [summary, detail].filter(Boolean).join(" — ") || "—";
    }
    case "remarks": {
      const list = Array.isArray(value) ? value : [];
      if (!list.length) return "—";
      const body = [...list].reverse().map((item) => `${item.text} (${[item.by || "Unknown", item.at].filter(Boolean).join(", ")})`).join(" | ");
      return list.length > 1 ? `${body} +${list.length - 1}` : body;
    }
    default:
      if (value == null || value === "") return "—";
      // Nested data (a list of items, an object): its names / a short "Label: value" line, not "[object Object]".
      if (typeof value === "object") return summarizeValue(value) || "—";
      return String(value);
  }
}

function remarkWhen(value) {
  if (!value) return "";
  const normalized = String(value).includes("T") ? String(value) : String(value).replace(" ", "T");
  const formatted = formatDateTime(normalized);
  return formatted === "—" ? String(value) : formatted;
}

function RemarkNote({ item }) {
  const when = remarkWhen(item.at);
  return (
    <div>
      <p className="break-words whitespace-pre-wrap text-ink">{item.text}</p>
      <p className="text-micro text-ink-muted">
        {item.by || "Unknown"}
        {when ? ` · ${when}` : ""}
      </p>
    </div>
  );
}

function RemarksCell({ remarks, orderId }) {
  const [open, setOpen] = useState(false);
  const list = Array.isArray(remarks) ? remarks : [];
  if (!list.length) return <span className="text-ink-muted">—</span>;
  const newestFirst = [...list].reverse();
  const latest = newestFirst[0];
  const count = list.length;
  return (
    <>
      <div className="flex w-full min-w-0 items-center gap-1.5">
        <span className="min-w-0 flex-1 truncate" title={latest.text}>
          {latest.text}
        </span>
        <button
          type="button"
          className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-1.5 text-ink-soft hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30"
          aria-label={count > 1 ? `Show all ${count} remarks` : "Show remark"}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setOpen(true);
          }}
        >
          <MessageSquare className="size-3.5" aria-hidden />
          {count > 1 ? <span className="text-micro font-semibold tabular text-brand-700">{count}</span> : null}
        </button>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Remarks" description={orderId ? `Order ${orderId}` : "Every note on this order"} size="md">
        <ul className="divide-y divide-line">
          {newestFirst.map((item, index) => (
            <li key={item.id || `${item.at}-${index}`} className="py-3 first:pt-0 last:pb-0">
              <RemarkNote item={item} />
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  );
}

function LineStatusCell({ row, activeLineId, onPickLine }) {
  const lines = Array.isArray(row.lines) ? row.lines : [];
  if (!lines.length) {
    const status = row.status;
    if (!status) return <span className="text-ink-muted">—</span>;
    return (
      <span className="inline-flex size-6 items-center justify-center" title={String(status)}>
        <StatusDot status={status} />
      </span>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      {lines.map((line) => {
        const current = line.status || "Placed";
        const label = line.productName || "Item";
        const awb = line.trackingId || "none";
        const active = String(activeLineId) === String(line.id);
        const title = [label, line.invoiceNumber, current, `AWB ${awb}`].filter(Boolean).join(" · ");
        return (
          <button
            key={line.id}
            type="button"
            title={title}
            aria-pressed={active}
            aria-label={`Show ${label}, status ${current}, AWB ${awb}`}
            className={cn("inline-flex size-6 items-center justify-center rounded-full", active && "ring-2 ring-brand-600 ring-offset-1")}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onPickLine?.(row.id, line);
            }}
          >
            <StatusDot status={current} />
          </button>
        );
      })}
    </div>
  );
}

export function Cell({ column, row, activeLineId, onPickLine }) {
  const value = row[column.key];
  const sub = column.sub ? row[column.sub] : null;
  let content;
  if (typeof column.render === "function") content = column.render(row, value);
  else if (column.type === "journey") content = <OrderProgress status={row[column.statusKey || "status"]} lines={row.lines} compact />;
  else if (column.type === "lineStatus") content = <LineStatusCell row={row} activeLineId={activeLineId} onPickLine={onPickLine} />;
  else if (column.type === "remarks") content = <RemarksCell remarks={value} orderId={row.id} />;
  else if (column.type === "image")
    content = value ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={value} alt="" loading="lazy" className="h-12 w-auto max-w-[96px] rounded border border-line object-contain" />
    ) : (
      <span className="text-ink-muted">—</span>
    );
  else if (column.type === "link")
    content = value ? (
      <a href={value} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-700 hover:underline">
        {column.linkLabel || "Open"}
      </a>
    ) : (
      <span className="text-ink-muted">—</span>
    );
  else if (column.type === "badge")
    // A fixed tone per value (column.tones), with an optional explanation on hover (column.titleKey).
    content = value ? (
      <span title={column.titleKey ? row[column.titleKey] || undefined : undefined}>
        <Badge tone={column.tones?.[value] ?? "neutral"}>{value}</Badge>
      </span>
    ) : (
      <span className="text-ink-muted">—</span>
    );
  else if (column.type === "status")
    content = (
      <>
        <span className="inline-flex items-center">
          <StatusBadge status={value} label={column.labels?.[value]} tone={column.tones?.[value]} />
          {column.times ? <StatusTimes lines={row.lines} /> : null}
        </span>
        {column.lineMix ? <LineMix lines={row.lines} status={value} /> : null}
      </>
    );
  else if (column.type === "boolean") content = <StatusBadge status={Boolean(value)} label={value ? column.trueLabel || "Yes" : column.falseLabel || "No"} />;
  else if (column.type === "takeRate") {
    const num = Number(value);
    const hasValue = value != null && value !== "" && !Number.isNaN(num);
    const isAlert = hasValue && num < 35;
    content = hasValue ? (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 whitespace-nowrap px-2 py-0.5 rounded-md text-xs font-semibold tabular",
          isAlert
            ? "bg-rose-100 text-rose-800 border border-rose-300 shadow-sm"
            : "bg-emerald-50 text-emerald-800 border border-emerald-200"
        )}
        title={isAlert ? "Take rate is below 35%! Margin risk alert." : "Healthy take rate"}
      >
        {isAlert && <AlertTriangle className="size-3.5 text-rose-600 shrink-0" aria-label="Take rate below 35% alert" />}
        {formatPercent(num)}
        {isAlert && <span className="text-micro uppercase font-bold tracking-wider text-rose-700 bg-rose-200/80 px-1 py-0.2 rounded">Low</span>}
      </span>
    ) : (
      <span className="text-ink-muted">—</span>
    );
  } else if (column.type === "contributionMargin") {
    const num = Number(value);
    const hasValue = value != null && value !== "" && !Number.isNaN(num);
    const isLoss = hasValue && num < 0;
    const isWarning = hasValue && num >= 0 && num < 50;
    content = hasValue ? (
      <span
        className={cn(
          "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-semibold tabular",
          isLoss
            ? "bg-rose-50 text-rose-700 border border-rose-200"
            : isWarning
            ? "bg-amber-50 text-amber-700 border border-amber-200"
            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
        )}
        title={isLoss ? "Loss-making margin!" : isWarning ? "Below target margin" : "Healthy margin"}
      >
        {formatINR(num)}
      </span>
    ) : (
      <span className="text-ink-muted">—</span>
    );
  } else if (column.type === "services") {
    const list = Array.isArray(value) ? value : (typeof value === "string" && value.trim() ? value.split(", ") : []);
    content = list.length ? (
      <div className="flex flex-wrap gap-1 max-w-[260px]">
        {list.map((item, idx) => {
          const name = typeof item === "string" ? item : item?.name || item?.code || "";
          return (
            <span
              key={idx}
              className="inline-flex items-center px-1.5 py-0.5 rounded text-micro font-medium bg-blue-50 text-blue-700 border border-blue-200"
            >
              {name}
            </span>
          );
        })}
      </div>
    ) : (
      <span className="text-ink-muted text-xs">None</span>
    );
  } else if (column.type === "weightVariance") {
    const vKg = Number(row.varianceKg ?? 0);
    const pct = Number(row.variancePct ?? 0);
    const hasValue = row.varianceKg != null && !Number.isNaN(vKg);
    const isAlert = hasValue && (vKg >= 0.5 || pct >= 30);
    const isWarning = hasValue && vKg > 0 && !isAlert;
    const sign = vKg > 0 ? "+" : "";
    content = hasValue ? (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-semibold tabular",
          isAlert
            ? "bg-rose-100 text-rose-800 border border-rose-300 shadow-sm"
            : isWarning
            ? "bg-amber-100 text-amber-800 border border-amber-300"
            : "bg-emerald-50 text-emerald-800 border border-emerald-200"
        )}
        title={`Declared: ${row.declaredKg ?? 0} kg | Charged: ${row.chargedKg ?? 0} kg | Variance: ${sign}${vKg} kg (${sign}${pct}%)`}
      >
        {isAlert && <AlertTriangle className="size-3.5 text-rose-600 shrink-0" aria-label="High weight discrepancy alert" />}
        {sign}{vKg.toFixed(2)} kg
        <span
          className={cn(
            "text-micro uppercase font-bold tracking-wider px-1 py-0.5 rounded",
            isAlert ? "text-rose-700 bg-rose-200/80" : isWarning ? "text-amber-700 bg-amber-200/80" : "text-emerald-700 bg-emerald-200/80"
          )}
        >
          {sign}{pct.toFixed(0)}%
        </span>
      </span>
    ) : (
      <span className="text-ink-muted">—</span>
    );
  } else if (column.type === "suggestedWeight") {
    const sKg = Number(row.suggestedWeightKg ?? 0);
    const catalogWeight = row.currentCatalogWeight ? Number(row.currentCatalogWeight) : null;
    const catalogLabel = catalogWeight ? (catalogWeight >= 1000 ? `${(catalogWeight / 1000).toFixed(2)} kg` : `${catalogWeight}g`) : null;
    content = (
      <div className="flex flex-col min-w-0">
        <span className="font-semibold text-ink tabular flex items-center gap-1 text-xs">
          {sKg >= 1 ? `${sKg.toFixed(2)} kg` : `${Math.round(sKg * 1000)}g`}
          <span className="text-micro font-bold text-emerald-700 bg-emerald-100 border border-emerald-200 px-1 py-0.2 rounded">
            Courier
          </span>
        </span>
        <span className="text-micro text-ink-muted truncate">
          Catalog: {catalogLabel ? <strong className="font-medium text-ink-soft">{catalogLabel}</strong> : "—"}
        </span>
      </div>
    );
  }
  else {
    const text = formatCellValue(column, row);
    const href = resolveHref(column.href, row);

    // dangerKey: another field of the row that, when truthy, flags this value (e.g. an overdue SLA).
    
    const danger = column.dangerKey && Boolean(Number(row[column.dangerKey]) || row[column.dangerKey] === true);
    const external = href && /^https?:\/\//i.test(href);

    content = href ? (
      external ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-brand-700 hover:underline inline-flex items-center gap-1"
          title={column.key === "awb" ? "Open tracking in courier portal" : undefined}
        >
          {text}
        </a>
      ) : (
        <Link href={href} className="font-medium text-brand-700 hover:underline">
          {text}
        </Link>
      )
    ) : (
      <span className={cn(column.type === "mono" && "font-mono text-label", column.emphasis && "font-medium text-ink", danger && "inline-flex items-center gap-1 font-bold text-danger-ink")}>
        {text}
        {danger && <Clock className="size-3.5" aria-label="Overdue" />}
      </span>
    );
  }
  return (
    <div className={cn("min-w-0", column.wrap ? "whitespace-normal" : "truncate")}>
      {content}
      {sub != null && sub !== "" && <div className="truncate text-xs text-ink-muted">{column.subType ? formatCellValue({ type: column.subType, key: column.sub }, row) : String(sub)}</div>}
    </div>
  );
}
