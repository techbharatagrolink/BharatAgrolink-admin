"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

// the automatic sync runs at most once in this many ms per browser tab (it ran on every visit of the sheet)
const AUTO_SYNC_GAP = 5 * 60_000;
const SYNC_STAMP = "ba_aisensy_sync_at";

/** AiSensy sync through its route handler (not a server action, so it never holds up the page's other loads). */
async function runSync() {
  try {
    const res = await fetch("/admin/crm/leads/aisensy-sync", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    return await res.json();
  } catch {
    return { ok: false, message: "AiSensy sync failed. Check your connection." };
  }
}

/** The AiSensy sync the sheet runs when it opens (once per 5 minutes). Rendered once by the page. */
export function AisensyAutoSync({ canSync = true }) {
  const router = useRouter();
  const { notify } = useToast();
  const started = useRef(false);

  useEffect(() => {
    if (started.current || !canSync) return;
    started.current = true;
    try {
      const last = Number(sessionStorage.getItem(SYNC_STAMP) || 0);
      if (Date.now() - last < AUTO_SYNC_GAP) return;
      sessionStorage.setItem(SYNC_STAMP, String(Date.now()));
    } catch {}
    runSync().then((result) => {
      const changed = (result?.created || 0) + (result?.updated || 0);
      if (result?.ok && changed > 0) {
        notify({ message: `AiSensy sync: ${result.created || 0} new, ${result.updated || 0} updated.`, tone: "success" });
        router.refresh();
      }
    });
  }, [notify, router, canSync]);
  return null;
}

/** "Sync AiSensy" (admins and managers): shown in the sales target panel's header on the CRM Lead Sheet. */
export function SyncAisensyButton({ size = "sm" } = {}) {
  const router = useRouter();
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);
  const sync = async () => {
    setBusy(true);
    const result = await runSync();
    setBusy(false);
    if (!result?.ok) notify({ message: result?.message || "AiSensy sync failed.", tone: "error" });
    else {
      notify({ message: result.allowed === false ? "AiSensy sync runs for admins and managers." : `Synced. ${result.created || 0} new, ${result.updated || 0} updated.`, tone: "success" });
      if ((result.created || 0) + (result.updated || 0) > 0) router.refresh();
    }
  };
  return (
    <Button size={size} variant="secondary" loading={busy} onClick={sync}>
      Sync AiSensy
    </Button>
  );
}
