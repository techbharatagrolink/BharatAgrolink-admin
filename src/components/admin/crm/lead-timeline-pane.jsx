"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { History } from "lucide-react";
import { cn } from "@/lib/utils";
import { CrmLeadPanel } from "@/components/admin/crm/crm-lead-panel";

/*
 * Right side of CRM > Agent Activity: the activity timeline of the lead picked in the list (?lead=<id>), the same
 * panel as on the lead sheet (CrmLeadPanel: assigned agent, last contacted, last discussion, follow-up, timeline).
 * Wide screens: a sticky column; narrower ones: a drawer from the right. Nothing picked: a short hint.
 */
export function LeadTimelinePane({ canOrder = false, className }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const leadId = /^\d+$/.test(searchParams.get("lead") ?? "") ? searchParams.get("lead") : "";

  const close = () => {
    const next = new URLSearchParams(searchParams.toString());
    next.delete("lead");
    const qs = next.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  if (!leadId) {
    return (
      <aside className={cn("hidden rounded-xl border border-dashed border-line-strong bg-surface-muted/40 p-6 text-center xl:sticky xl:top-4 xl:block", className)}>
        <History className="mx-auto size-8 text-ink-muted" aria-hidden />
        <p className="mt-2 text-sm font-semibold text-ink">Lead timeline</p>
        <p className="mt-1 text-sm text-ink-muted">Click a lead in the list to see who talked to them, what was discussed and when.</p>
      </aside>
    );
  }

  return (
    <>
      <button type="button" aria-label="Close lead timeline" onClick={close} className="fixed inset-0 z-40 bg-black/30 xl:hidden" />
      <aside
        className={cn(
          "flex min-h-0 flex-col overflow-hidden rounded-xl border border-line bg-surface xl:sticky xl:top-4 xl:max-h-[calc(100vh-6rem)]",
          "max-xl:fixed max-xl:inset-y-0 max-xl:right-0 max-xl:z-50 max-xl:w-[26rem] max-xl:max-w-full max-xl:rounded-none max-xl:shadow-2xl",
          className,
        )}
        aria-label="Lead timeline"
      >
        <CrmLeadPanel
          key={leadId}
          leadId={leadId}
          canOrder={canOrder}
          onBack={close}
          onOpenProfile={(id) => router.push(`/admin/crm/leads?lead=${id}&profile=${id}`)}
        />
      </aside>
    </>
  );
}
