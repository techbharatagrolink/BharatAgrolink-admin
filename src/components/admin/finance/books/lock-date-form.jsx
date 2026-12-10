"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { setLockDateAction } from "@/lib/actions/admin/finance-books";

/** Lock date (Super Admin): nothing dated on or before it can be posted or reversed. Empty = unlocked. */
export function LockDateForm({ lockDate }) {
  const router = useRouter();
  const { notify } = useToast();
  const [date, setDate] = useState(lockDate || "");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  const save = (value) => start(async () => {
    if (reason.trim().length < 3) return setMessage("Give a reason.");
    const result = await setLockDateAction(value, reason);
    if (!result.ok) return setMessage(result.message);
    setMessage("");
    setReason("");
    notify(value ? `Books locked up to ${value}.` : "Lock removed.");
    router.refresh();
  });

  return (
    <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
      <Field label="Lock up to (inclusive)">
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label="Reason" required>
        <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="e.g. November closed" />
      </Field>
      <div className="flex gap-2">
        <Button variant="primary" onClick={() => save(date)} loading={pending} disabled={!date}>Save lock</Button>
        {lockDate && <Button variant="secondary" onClick={() => save("")} disabled={pending}>Unlock</Button>}
      </div>
      {message && <p className="text-sm text-danger-ink sm:col-span-3">{message}</p>}
    </div>
  );
}
