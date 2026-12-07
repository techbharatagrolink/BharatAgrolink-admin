"use client";

import Link from "next/link";
import { useState } from "react";
import { loadProductPricingAction, previewProductPricingAction } from "@/lib/actions/admin/pricing-factors";
import { Badge } from "@/components/ui/badge";
import { formatINR, formatNumber } from "@/lib/format";
import { GridTable } from "@/components/data-table/grid-table";
import { ExportButton } from "@/components/data-table/export-button";
import { CardsQuickView } from "@/components/data-table/record/cards-quick-view";

const VERDICT_LABEL = { loss: "Loss-making", below_floor: "Below floor CM" };
const VERDICT_TONE = { loss: "danger", below_floor: "warning" };

const EXPORT_COLUMNS = [
  { label: "Product ID", value: (r) => r.id },
  { label: "Name", value: (r) => r.name },
  { label: "SKU", value: (r) => r.sku },
  { label: "Vendor", value: (r) => r.vendor },
  { label: "Category", value: (r) => r.category },
  { label: "Verdict", value: (r) => VERDICT_LABEL[r.verdict] ?? r.verdict },
  { label: "Contribution Margin (₹)", value: (r) => r.contributionMargin },
  { label: "Take Rate %", value: (r) => r.takeRate },
  { label: "Display Price (₹)", value: (r) => r.display },
  { label: "Stock", value: (r) => r.stock },
];

/** Asks the pricing engine's own FROM_ACTUALS solve what take rate would hit the live target margin — never saves anything. */
async function suggestCorrection(id) {
  const loaded = await loadProductPricingAction(id, 0);
  if (!loaded.ok) return { error: loaded.message };
  const p = loaded.pricing;
  const targetMarginBps = p.config?.defaultTargetMarginBps;
  const body = {
    mode: "FROM_ACTUALS",
    targetMarginBps,
    mrp: p.input.mrp,
    nrv: p.input.nrv,
    gstPercent: p.input.gstPercent,
    hsn: p.input.hsn,
    serviceCodes: p.services?.selected ?? [],
    serviceBasis: p.services?.basis ?? "ORDER_VALUE",
    factors: (p.result.factors || []).map((f) => ({ code: f.code, overridden: f.overridden, actual: f.overridden ? f.actualAmount : "", notes: f.notes || "" })),
  };
  const preview = await previewProductPricingAction(id, body);
  if (!preview.ok) return { error: preview.message };
  return {
    current: { takeRate: p.result.takeRate, displayPrice: p.result.displayPrice },
    suggested: { takeRate: preview.pricing.result.takeRate, displayPrice: preview.pricing.result.displayPrice },
    targetPct: targetMarginBps != null ? (targetMarginBps / 100).toFixed(2) : "—",
  };
}

function SuggestionRow({ id }) {
  const [state, setState] = useState({ status: "idle" });

  const run = async () => {
    setState({ status: "loading" });
    const result = await suggestCorrection(id);
    setState(result.error ? { status: "error", message: result.error } : { status: "done", ...result });
  };

  if (state.status === "idle") {
    return (
      <button type="button" onClick={run} className="text-xs font-medium text-brand-700 hover:underline">
        Suggest correction
      </button>
    );
  }
  if (state.status === "loading") return <span className="text-xs text-ink-muted">Calculating…</span>;
  if (state.status === "error") return <span className="text-xs text-danger-ink">{state.message}</span>;
  return (
    <div className="text-xs">
      <p className="text-ink-muted">
        To hit {state.targetPct}% contribution: take rate {state.current.takeRate}% <span className="text-ink-muted">→</span>{" "}
        <span className="font-medium text-ink">{state.suggested.takeRate}%</span>
      </p>
      <p className="text-ink-muted">
        Display price {formatINR(state.current.displayPrice)} <span className="text-ink-muted">→</span>{" "}
        <span className="font-medium text-ink">{formatINR(state.suggested.displayPrice)}</span>
      </p>
      <Link href={`/admin/products/${id}`} className="font-medium text-brand-700 hover:underline">
        Open product to apply →
      </Link>
    </div>
  );
}

export function ProfitabilityAuditTable({ rows }) {
  // The table's columns: the grid (tablet / desktop) and the quick view of the phone cards.
  const qvColumns = [
            {
              key: "product",
              label: "Product",
              render: (r) => (
                <>
                  <Link href={`/admin/products/${r.id}`} className="font-medium text-brand-700 hover:underline">
                    {r.name}
                  </Link>
                  <div className="text-xs text-ink-muted">{r.sku} · {r.category}</div>
                </>
              ),
            },
            { key: "vendor", label: "Vendor", render: (r) => <span className="text-ink-soft">{r.vendor}</span> },
            { key: "verdict", label: "Verdict", render: (r) => <Badge tone={VERDICT_TONE[r.verdict] || "neutral"}>{VERDICT_LABEL[r.verdict] || r.verdict}</Badge> },
            { key: "margin", label: "Contribution margin", align: "right", render: (r) => <span className="font-medium text-ink">{formatINR(r.contributionMargin)}</span> },
            { key: "takeRate", label: "Take rate", align: "right", render: (r) => `${r.takeRate}%` },
            { key: "display", label: "Display price", align: "right", render: (r) => formatINR(r.display) },
            { key: "correction", label: "Correction", render: (r) => <SuggestionRow id={r.id} /> },
          ];

  return (
    <div>
      <div className="flex justify-end border-b border-line p-3">
        <ExportButton name="profitability-audit" columns={EXPORT_COLUMNS} rows={rows} size="xs" />
      </div>
      <div className="hidden border-t border-line md:block">
        <GridTable
          rows={rows}
          rowKey="id"
          columns={qvColumns}
        />
      </div>
      <ul className="space-y-2.5 border-t border-line p-3 md:hidden" data-qv-list="profitability-audit">
          <CardsQuickView listId="profitability-audit" columns={qvColumns} rows={rows} />
        {rows.map((r, qvI) => (
          <li data-qv-index={qvI} key={r.id} className="cursor-pointer active:bg-surface-muted rounded-xl border border-line p-3">
            <div className="flex items-center justify-between gap-2">
              <Link href={`/admin/products/${r.id}`} className="font-medium text-brand-700 hover:underline">
                {r.name}
              </Link>
              <Badge tone={VERDICT_TONE[r.verdict] || "neutral"}>{VERDICT_LABEL[r.verdict] || r.verdict}</Badge>
            </div>
            <p className="text-xs text-ink-muted">{r.sku} · {r.vendor} · {r.category}</p>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-small">
              <div><dt className="text-xs text-ink-muted">Contribution margin</dt><dd className="font-medium text-ink">{formatINR(r.contributionMargin)}</dd></div>
              <div><dt className="text-xs text-ink-muted">Take rate</dt><dd className="text-ink-soft">{r.takeRate}%</dd></div>
              <div><dt className="text-xs text-ink-muted">Display price</dt><dd className="text-ink-soft">{formatINR(r.display)}</dd></div>
              <div><dt className="text-xs text-ink-muted">Stock</dt><dd className="text-ink-soft">{formatNumber(r.stock)}</dd></div>
            </dl>
            <div className="mt-2">
              <SuggestionRow id={r.id} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
