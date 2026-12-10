"use client";

import { useEffect, useState } from "react";
import { History, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import { orderJourneyAction } from "@/lib/actions/admin/orders";
import { OrderProgress } from "../order-progress";

/** Journeys already loaded in this visit, so Prev / Next and reopening are instant. */
const cache = new Map();

/*
 * "Order activity" in the Manage Orders / My Orders pop-up: the order's journey, oldest first (placed,
 * verification, each product's status, remarks). Loaded when the pop-up opens; read-only.
 */
export function OrderJourney({ orderId, status, lines }) {
  const [state, setState] = useState(() => ({ orderId, ...(cache.get(orderId) ?? { status: "loading" }) }));
  useEffect(() => {
    if (cache.has(orderId)) return undefined;
    let live = true;
    orderJourneyAction(orderId)
      .then((res) => {
        const next = res?.ok ? { status: "ok", items: res.items } : { status: "error", message: res?.message || "Could not load the order activity." };
        if (res?.ok) cache.set(orderId, next);
        if (live) setState({ orderId, ...next });
      })
      .catch(() => live && setState({ orderId, status: "error", message: "Could not load the order activity." }));
    return () => {
      live = false;
    };
  }, [orderId]);

  const visibleState = state.orderId === orderId
    ? state
    : cache.get(orderId) ?? { status: "loading" };

  return (
    <section className="mt-2 border-t border-line pt-3 pb-1" aria-label="Order activity">
      <h3 className="mb-2.5 inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
        <History className="size-4 text-brand-600" strokeWidth={2.25} aria-hidden /> Order activity
      </h3>
      {status ? (
        <div className="mb-3 rounded-xl border border-line bg-surface-muted/60 px-2 py-3">
          <OrderProgress status={status} lines={lines} />
        </div>
      ) : null}
      {visibleState.status === "loading" ? (
        <p className="flex items-center gap-2 py-2 text-sm text-ink-muted">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Loading the order journey…
        </p>
      ) : visibleState.status === "error" ? (
        <p class="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-ink">{visibleState.message}</p>
      ) : !visibleState.items.length ? (
        <p className="text-sm text-ink-muted">No activity yet.</p>
      ) : (
        <ol className="relative ml-1.5 space-y-3 border-l border-line pl-4">
          {visibleState.items.map((item, i) => (
            <li key={`${item.id}-${i}`} className="relative">
              <span
                className={cn(
                  "absolute top-1.5 -left-[21.5px] size-2.5 rounded-full ring-4 ring-surface",
                  item.tone === "danger" ? "bg-danger" : item.tone === "remark" ? "bg-sky-500" : i === visibleState.items.length - 1 ? "bg-brand-600" : "bg-brand-400",
                )}
                aria-hidden
              />
              <p className={cn("text-sm leading-snug font-medium break-words", item.tone === "danger" ? "text-danger-ink" : "text-ink")}>{item.title}</p>
              {item.description ? <p className="text-[13px] leading-snug break-words text-ink-soft">{item.description}</p> : null}
              {item.at ? <p className="mt-0.5 text-xs text-ink-muted tabular">{formatDateTime(item.at)}</p> : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
