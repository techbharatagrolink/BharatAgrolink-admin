"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { reverseJournalAction } from "@/lib/actions/admin/finance-books";

/** Reverse a posted entry (Super Admin): posts the mirror entry on `date` (default today), with a reason. */
export function ReverseButton({ journalId, journalNo, entryDate, today }) {
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(today);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  const submit = () => start(async () => {
    if (reason.trim().length < 3) return setMessage("Give a reason.");
    const result = await reverseJournalAction(journalId, date, reason);
    if (!result.ok) return setMessage(result.message);
    notify(`Reversed as ${result.data?.journalNo ?? "a new entry"}.`);
    setOpen(false);
    if (result.data?.id) router.push(`/admin/finance/books/journals/${result.data.id}`);
    else router.refresh();
  });

  return (
    <>
      <Button variant="danger" onClick={() => { setMessage(""); setOpen(true); }}>
        <Undo2 className="size-4" aria-hidden /> Reverse
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Reverse ${journalNo}`}
        description="A new entry with every debit and credit swapped is posted. The original stays as it is; both are linked."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>Cancel</Button>
            <Button variant="danger" onClick={submit} loading={pending}>Reverse entry</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Reversal date" hint={`Not before ${entryDate}, and after the lock date.`}>
            <Input type="date" value={date} min={entryDate} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Reason" required>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="e.g. wrong commission rule, re-run after fix" />
          </Field>
          {message && <p className="text-sm text-danger-ink">{message}</p>}
        </div>
      </Dialog>
    </>
  );
}
