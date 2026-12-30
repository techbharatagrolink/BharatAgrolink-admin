"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { postForeignInvoiceAction } from "@/lib/actions/admin/finance-purchases";

/** A USD invoice: the rupees the card statement shows; its expense is then made with the PDF on it. */
export function RupeesForm({ id }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const save = (e) => {
    e.preventDefault();
    start(async () => {
      setMessage("");
      const r = await postForeignInvoiceAction(id, Number(amount));
      if (!r.ok) return setMessage(r.message);
      notify(r.data?.action === "attach" ? "PDF put on the entry already in the books." : "Expense added.");
      router.refresh();
    });
  };
  return (
    <form onSubmit={save} className="mt-1 flex items-center gap-2">
      <Input type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="₹ charged" aria-label="Rupees charged on the card" className="w-32" />
      <Button size="sm" variant="secondary" type="submit" loading={pending} disabled={!amount}>Add</Button>
      {message && <span className="text-xs text-danger-ink" role="alert">{message}</span>}
    </form>
  );
}
