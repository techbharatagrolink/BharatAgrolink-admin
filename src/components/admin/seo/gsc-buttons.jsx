"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { PlugZap, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { runGscSyncAction, testGscAction } from "@/lib/actions/admin/seo";

/** "Sync now" for Search Console: free and read-only, so no confirmation. It also runs daily. */
export function GscSyncButton({ running }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, startTransition] = useTransition();
  const run = () =>
    startTransition(async () => {
      const res = await runGscSyncAction();
      notify(res.ok ? { message: "Search Console sync started. The first sync (90 days) can take a few minutes; refresh to see the data." } : { tone: "error", message: res.message });
      if (res.ok) router.refresh();
    });
  return (
    <Button size="sm" variant="primary" onClick={run} loading={pending} disabled={running}>
      <RefreshCw className="size-4" aria-hidden />
      {running ? "Sync running…" : "Sync now"}
    </Button>
  );
}

/** "Test connection": can the service account see the property? Read-only; nothing is stored. */
export function GscTestButton() {
  const { notify } = useToast();
  const [pending, startTransition] = useTransition();
  const run = () =>
    startTransition(async () => {
      const res = await testGscAction();
      if (!res.ok) return notify({ tone: "error", message: res.message });
      const d = res.data;
      notify(
        d.found
          ? { message: `Connected to ${d.siteUrl} (${d.permission}).` }
          : {
              tone: "error",
              message: d.visibleSites.length
                ? `The service account cannot see ${d.siteUrl}. It can see: ${d.visibleSites.join(", ")}. Check GSC_SITE_URL.`
                : `The service account cannot see any property yet. Add its email in Search Console > Settings > Users and permissions.`,
            }
      );
    });
  return (
    <Button size="sm" variant="outline" onClick={run} loading={pending}>
      <PlugZap className="size-4" aria-hidden />
      Test connection
    </Button>
  );
}
