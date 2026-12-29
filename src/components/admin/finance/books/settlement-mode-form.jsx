"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { setSettlementModeAction } from "@/lib/actions/admin/finance-books";

/**
 * Settlement mode (escrow addendum, Super Admin): Direct = Razorpay settles to the BAL bank and BAL pays the seller;
 * Escrow = from the start date Razorpay's escrow pays the seller directly (seller payouts settle out of Razorpay
 * Receivable, not the bank). Payments before the start date keep their route. Refund Credits alert level in rupees.
 */
export function SettlementModeForm({ mode, escrowFrom, refundCreditsMin, refundCreditsOpening }) {
  const router = useRouter();
  const { notify } = useToast();
  const [values, setValues] = useState({ mode: mode || "direct", escrowFrom: escrowFrom || "", refundCreditsMin: String(refundCreditsMin ?? 1000), refundCreditsOpening: String(refundCreditsOpening ?? 0) });
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }));

  const save = () => start(async () => {
    if (values.mode === "escrow" && !values.escrowFrom) return setMessage("Enter the date the escrow starts.");
    if (reason.trim().length < 3) return setMessage("Give a reason.");
    const result = await setSettlementModeAction(values, reason);
    if (!result.ok) return setMessage(result.message);
    setMessage("");
    setReason("");
    notify(values.mode === "escrow" ? `Escrow settlement from ${values.escrowFrom}.` : "Direct bank settlement.");
    router.refresh();
  });

  return (
    <div className="grid gap-3 sm:grid-cols-6 sm:items-end">
      <Field label="Settlement mode">
        <Select value={values.mode} onChange={set("mode")}>
          <option value="direct">Direct bank settlement</option>
          <option value="escrow">Escrow (Razorpay pays the seller)</option>
        </Select>
      </Field>
      <Field label="Escrow from">
        <Input type="date" value={values.escrowFrom} onChange={set("escrowFrom")} disabled={values.mode !== "escrow"} />
      </Field>
      <Field label="Refund Credits alert below (₹)">
        <Input type="number" min="0" step="1" value={values.refundCreditsMin} onChange={set("refundCreditsMin")} />
      </Field>
      <Field label="Refund Credits on books start (₹)" hint="Opening balance: posted Dr 1305 / Cr 3004">
        <Input type="number" min="0" step="0.01" value={values.refundCreditsOpening} onChange={set("refundCreditsOpening")} />
      </Field>
      <Field label="Reason" required>
        <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="e.g. Route agreement signed" />
      </Field>
      <div><Button variant="primary" onClick={save} loading={pending}>Save</Button></div>
      {message && <p className="text-sm text-danger-ink sm:col-span-6">{message}</p>}
    </div>
  );
}
