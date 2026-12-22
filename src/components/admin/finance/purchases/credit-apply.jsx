"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { applyVendorCreditAction, removeCreditApplicationAction } from "@/lib/actions/admin/finance-purchases";

const fmt = (v) => (Number(v) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Set the credit left on a vendor credit against the provider's unpaid bills. */
export function ApplyCredit({ creditId, balance, bills }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [amounts, setAmounts] = useState({});
  const used = Object.values(amounts).reduce((s, v) => s + (Number(v) || 0), 0);
  const save = () => start(async () => {
    const list = Object.entries(amounts).filter(([, v]) => Number(v) > 0).map(([billId, amount]) => ({ billId, amount }));
    const r = await applyVendorCreditAction(creditId, list);
    if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
    notify({ tone: "success", message: "Credit set against the bill(s)." });
    setAmounts({});
    router.refresh();
  });
  if (!bills.length) return <p className="text-sm text-ink-muted">This provider has no unpaid bills.</p>;
  return (
    <div className="space-y-2">
      {bills.map((b) => (
        <div key={b.id} className="flex items-center justify-between gap-2 text-sm">
          <span>{b.billNo} <span className="text-xs text-ink-muted">due ₹{fmt(b.balanceDue)}</span></span>
          <Input type="number" min="0" step="0.01" className="w-28 text-right" value={amounts[b.id] ?? ""}
            onChange={(e) => setAmounts((s) => ({ ...s, [b.id]: e.target.value }))}
            onFocus={() => !amounts[b.id] && setAmounts((s) => ({ ...s, [b.id]: String(Math.min(b.balanceDue, Math.max(0, balance - used))) }))} />
        </div>
      ))}
      <div className="flex items-center justify-between pt-1 text-xs text-ink-muted">
        <span>Using ₹{fmt(used)} of ₹{fmt(balance)}</span>
        <Button size="sm" variant="primary" loading={pending} disabled={used <= 0 || used > balance + 0.001} onClick={save}>Apply</Button>
      </div>
    </div>
  );
}

/** Takes one application off its bill. */
export function RemoveApplication({ creditId, applicationId }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  return (
    <Button size="sm" variant="ghost" loading={pending} onClick={() => start(async () => {
      const r = await removeCreditApplicationAction(creditId, applicationId);
      if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
      notify({ tone: "success", message: "Removed from the bill." });
      router.refresh();
    })}>Remove</Button>
  );
}
