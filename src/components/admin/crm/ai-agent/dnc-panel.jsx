"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { Notice } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { aiDncAddAction, aiDncRemoveAction } from "@/lib/actions/admin/ai-agent";
import { when } from "./format";

const th = "px-3 py-2 text-left text-xs font-medium whitespace-nowrap text-ink-muted";
const td = "px-3 py-2.5 align-top";

const SOURCES = { customer_request: "Customer asked (on a call)", admin: "Added by staff", provider: "Voice platform", import: "Imported" };

/** Add a number by hand (edit). The list shows masked numbers; removing needs a super admin and a reason. */
export function AiDncAddForm() {
  const router = useRouter();
  const { notify } = useToast();
  const [mobile, setMobile] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const result = await aiDncAddAction({ mobile, reason });
    setBusy(false);
    if (!result.ok) return setError(result.message);
    setMobile("");
    setReason("");
    notify(`${result.data?.mobile ?? "Number"} added to the do-not-call list.`);
    router.refresh();
  };

  return (
    <form onSubmit={save} className="grid items-end gap-3 border-b border-line px-4 py-3 sm:grid-cols-[12rem_minmax(0,1fr)_auto]">
      <Field label="Mobile number" required>
        {({ id }) => <Input id={id} value={mobile} onChange={(e) => setMobile(e.target.value)} inputMode="numeric" maxLength={14} placeholder="10-digit mobile" autoComplete="off" />}
      </Field>
      <Field label="Reason" required>
        {({ id }) => <Input id={id} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} placeholder="e.g. Asked on WhatsApp not to be called" />}
      </Field>
      <Button type="submit" variant="danger" loading={busy}>
        <Ban className="size-4" aria-hidden /> Add
      </Button>
      {error && (
        <Notice tone="danger" className="sm:col-span-3">
          {error}
        </Notice>
      )}
    </form>
  );
}

export function AiDncTable({ entries, canRemove }) {
  const router = useRouter();
  const { notify } = useToast();
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const remove = async (reason) => {
    setBusy(true);
    // optional chain: the React Compiler memoizes this handler on removing?.ref, and removing is null when closed
    const result = await aiDncRemoveAction(removing?.ref, reason);
    setBusy(false);
    if (!result.ok) return notify({ tone: "error", message: result.message, duration: 7000 });
    setRemoving(null);
    notify(`${result.data?.mobile ?? "Number"} removed from the do-not-call list.`);
    router.refresh();
  };

  if (!entries.length) return <EmptyState title="The do-not-call list is empty" description="Numbers that must never be called by AI appear here." />;

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="border-b border-line bg-surface-muted">
            <tr>
              <th className={th}>Mobile</th>
              <th className={th}>Reason</th>
              <th className={th}>Added by</th>
              <th className={th}>Added</th>
              {canRemove && <th className={th} />}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {entries.map((e) => (
              <tr key={e.ref}>
                <td className={`${td} tabular`}>{e.mobile}</td>
                <td className={td}>{e.reason || "—"}</td>
                <td className={td}>
                  {SOURCES[e.source] ?? e.source}
                  {e.added_by ? <span className="block text-xs text-ink-muted">Staff #{e.added_by}</span> : null}
                </td>
                <td className={`${td} whitespace-nowrap`}>{when(e.added_at)}</td>
                {canRemove && (
                  <td className={`${td} text-right`}>
                    <Button size="xs" variant="secondary" onClick={() => setRemoving(e)}>
                      Remove
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmDialog
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={remove}
        loading={busy}
        tone="warning"
        requireReason
        title={`Remove ${removing?.mobile ?? ""} from do-not-call?`}
        description={
          removing?.source === "customer_request"
            ? "This customer asked not to be called. Record their new consent first (CRM Leads tab → Consent), otherwise removal is refused."
            : "The AI agent may call this number again. The reason is saved in the audit log."
        }
        confirmLabel="Remove"
      />
    </>
  );
}
