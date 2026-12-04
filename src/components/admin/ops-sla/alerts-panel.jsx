"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BellRing } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/*
 * "Act now" list: sub-orders past (or near) a stage time limit, KYC waiting, high RTO risk.
 * Tabs filter by alert type; "Past SLA" shows only breached items. Oldest overdue first.
 */

const SEVERITY = {
  breached: { tone: "danger", label: "Past SLA" },
  at_risk: { tone: "warning", label: "Near SLA" },
  risk: { tone: "warning", label: "Risk" },
};
const ACTION = {
  booking: "Book the shipment with a courier",
  pickup: "Chase the seller / courier pickup",
  transit: "Check the courier: no movement",
  delivery: "Call the customer and courier",
  ndr: "Re-attempt or confirm the address",
  call: "Call the customer: delivered OK?",
  kyc: "Review the seller's KYC documents",
  rto_risk: "Confirm with the customer before dispatch",
};
const PAGE = 50;

const age = (h) => (h == null ? "—" : h >= 48 ? `${Math.floor(h / 24)} d ${Math.round(h % 24)} h` : `${Math.round(h)} h`);

export function AlertsPanel({ alerts = [], counts = [], initial = "", person = false, owner = "", compact = false }) {
  const [tab, setTab] = useState(initial || "all");
  const [limit, setLimit] = useState(compact ? 15 : PAGE);
  const breachedTotal = alerts.filter((a) => a.severity === "breached").length;
  const rows = useMemo(
    () => alerts.filter((a) => (tab === "all" ? true : tab === "breached" ? a.severity === "breached" : a.type === tab)),
    [alerts, tab],
  );
  const tabs = [
    { id: "all", label: "All", n: alerts.length },
    { id: "breached", label: "Past SLA", n: breachedTotal, danger: true },
    ...counts.map((c) => ({ id: c.type, label: c.label, n: c.total, breached: c.breached })),
  ];

  return (
    <Card>
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            <BellRing className="size-4 text-danger-ink" aria-hidden />
            {person ? `${owner ? `${owner}: a` : "My a"}lerts · act now` : "Alerts · act now"}
          </span>
        }
        description={`Live: every open item past or near its time limit${person ? (owner ? ` on ${owner}'s orders` : " on your orders") : ""}. Oldest overdue first.`}
      />
      <div className="flex flex-wrap gap-1.5 border-b border-line px-4 py-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setLimit(compact ? 15 : PAGE);
            }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition",
              tab === t.id ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line text-ink-soft hover:border-line-strong",
            )}
          >
            {t.label}
            <span className={cn("rounded-full px-1.5 tabular", t.danger || t.breached ? "bg-danger-bg text-danger-ink" : "bg-neutral-bg text-neutral-ink")}>{t.n}</span>
          </button>
        ))}
      </div>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-micro uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-2 font-semibold">Issue</th>
                <th className="px-3 py-2 font-semibold">Order / seller</th>
                <th className="px-3 py-2 font-semibold">Customer · product</th>
                {person ? null : <th className="px-3 py-2 font-semibold">Owner</th>}
                <th className="px-3 py-2 text-right font-semibold">Waiting</th>
                <th className="px-4 py-2 text-right font-semibold">Over limit by</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, limit).map((a) => (
                <tr key={a.id} className="border-b border-line/60 align-top last:border-0">
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-2">
                      <Badge tone={SEVERITY[a.severity]?.tone ?? "neutral"}>{SEVERITY[a.severity]?.label ?? a.severity}</Badge>
                      <span className="font-medium text-ink">{a.typeLabel}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-ink-muted">{a.detail ?? ACTION[a.type]}</p>
                  </td>
                  <td className="px-3 py-2">
                    <Link href={a.href} className="font-mono text-xs text-brand-700 hover:underline">
                      {a.orderId ?? a.seller}
                    </Link>
                    {a.orderId && a.seller ? <span className="block max-w-44 truncate text-xs text-ink-muted" title={a.seller}>{a.seller}</span> : null}
                  </td>
                  <td className="px-3 py-2">
                    <span className="block max-w-56 truncate text-xs text-ink">{a.customer || "—"}</span>
                    <span className="block max-w-56 truncate text-xs text-ink-muted" title={a.product}>{a.product}</span>
                  </td>
                  {person ? null : <td className="px-3 py-2 text-xs">{a.owner === "Unassigned" ? <span className="text-ink-muted">Unassigned</span> : a.owner}</td>}
                  <td className="px-3 py-2 text-right text-xs tabular" title={a.since ? `Since ${formatDateTime(a.since)}` : undefined}>
                    {age(a.ageHours)}
                  </td>
                  <td className={cn("px-4 py-2 text-right text-xs font-semibold tabular", a.overdueHours ? "text-danger-ink" : "text-ink-muted")} title={a.due ? `Due ${formatDateTime(a.due)} (limit ${a.slaHours} h)` : undefined}>
                    {a.overdueHours ? age(a.overdueHours) : a.severity === "at_risk" ? "Due soon" : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > limit ? (
            <div className="border-t border-line px-4 py-2 text-center">
              <button type="button" onClick={() => setLimit((n) => n + PAGE)} className="text-small font-medium text-brand-700 hover:underline">
                Show {Math.min(PAGE, rows.length - limit)} more of {rows.length - limit}
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="px-4 py-6 text-center text-sm text-ink-muted">Nothing here. Everything in this list is within its time limit.</p>
      )}
    </Card>
  );
}
