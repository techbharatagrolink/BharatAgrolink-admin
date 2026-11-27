"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { runAttributionAction } from "@/lib/actions/admin/seo";

/** "Run attribution now" for Orders & Revenue: free and fast (database only), so no confirmation. It also runs every hour. */
export function AttributionRunButton() {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, startTransition] = useTransition();
  const run = () =>
    startTransition(async () => {
      const res = await runAttributionAction();
      notify(
        res.ok
          ? { message: `Checked ${res.data.checked} recent orders without a source: ${res.data.attributed} newly linked to a visit.` }
          : { tone: "error", message: res.message }
      );
      if (res.ok) router.refresh();
    });
  return (
    <Button size="sm" variant="primary" onClick={run} loading={pending}>
      <RefreshCw className="size-4" aria-hidden />
      Run attribution now
    </Button>
  );
}
