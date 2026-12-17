"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { OctagonX, Play, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { aiEmergencyStopAction } from "@/lib/actions/admin/ai-agent";

const REFRESH_MS = 60_000;

/** Refresh, emergency stop (ON: anyone who may call; OFF: super admin) and a quiet refresh every minute. */
export function AiAgentHeaderActions({ stopped, canStop, canResume }) {
  const router = useRouter();
  const { notify } = useToast();
  const [refreshing, startRefresh] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") startRefresh(() => router.refresh());
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [router]);

  const toggle = async (reason) => {
    setSaving(true);
    const result = await aiEmergencyStopAction(!stopped, reason);
    setSaving(false);
    if (!result.ok) return notify({ tone: "error", message: result.message });
    setConfirm(false);
    notify(stopped ? "Calling resumed." : "Emergency stop is ON. No new AI calls will be placed.");
    router.refresh();
  };

  const showToggle = stopped ? canResume : canStop;

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => startRefresh(() => router.refresh())} loading={refreshing}>
        {!refreshing && <RefreshCw className="size-4" aria-hidden />} Refresh
      </Button>
      {showToggle &&
        (stopped ? (
          <Button variant="primary" size="sm" onClick={() => setConfirm(true)}>
            <Play className="size-4" aria-hidden /> Resume calling
          </Button>
        ) : (
          <Button variant="danger" size="sm" onClick={() => setConfirm(true)}>
            <OctagonX className="size-4" aria-hidden /> Emergency stop
          </Button>
        ))}
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={toggle}
        loading={saving}
        tone={stopped ? "warning" : "danger"}
        requireReason={stopped}
        title={stopped ? "Resume AI calling?" : "Stop all AI calling?"}
        description={
          stopped
            ? "New AI calls will be placed again. Write why it is safe to resume; it is saved in the agent's audit log."
            : "No new AI calls will be placed until a super admin resumes calling. Calls already running finish normally."
        }
        confirmLabel={stopped ? "Resume calling" : "Stop calling"}
      />
    </>
  );
}
