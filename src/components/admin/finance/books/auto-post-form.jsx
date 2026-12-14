"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { runOrderRuleAction, setAutoPostOrdersAction } from "@/lib/actions/admin/finance-books";

/** Super Admin: switch automatic entries from orders and online payments on / off (with a reason), and run the rules now. */
export function AutoPostForm({ on }) {
  const router = useRouter();
  const { notify } = useToast();
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const [running, startRun] = useTransition();

  const toggle = () => start(async () => {
    if (reason.trim().length < 3) return setMessage("Give a reason.");
    const result = await setAutoPostOrdersAction(!on, reason);
    if (!result.ok) return setMessage(result.message);
    setMessage("");
    setReason("");
    notify(on ? "Automatic order entries turned off." : "Automatic order entries turned on.");
    router.refresh();
  });

  const run = () => startRun(async () => {
    const result = await runOrderRuleAction();
    if (!result.ok) return setMessage(result.message);
    setMessage("");
    notify(result.data?.summary ?? "Done.");
    router.refresh();
  });

  return (
    <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
      <Field label="Reason" required className="sm:col-span-2">
        <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300}
          placeholder={on ? "e.g. pause while checking November" : "e.g. start books from 1 April 2026"} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button variant={on ? "secondary" : "primary"} onClick={toggle} loading={pending}>{on ? "Turn off" : "Turn on"}</Button>
        {on && (
          <Button variant="secondary" onClick={run} loading={running}>
            <Play className="size-4" aria-hidden /> Run now
          </Button>
        )}
      </div>
      {message && <p className="text-sm text-danger-ink sm:col-span-3">{message}</p>}
    </div>
  );
}
