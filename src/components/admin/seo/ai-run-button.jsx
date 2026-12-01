"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { runAiCheckAction } from "@/lib/actions/admin/seo";

// What one run costs on each platform, shown before it starts.
const COST = {
  chatgpt: "through the OpenAI API (paid: about $0.025 per prompt with web search)",
  gemini: "through the Gemini API (free tier without Google Search grounding; with grounding switched on, Google bills per search)",
  grok: "through the xAI API (paid: billed per request and per web search)",
};

/** "Run now" for one AI platform's check. Confirms first because every run calls an external, possibly paid API. */
export function AiRunButton({ platform = "chatgpt", label = "ChatGPT", promptCount, running }) {
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const run = () =>
    startTransition(async () => {
      const res = await runAiCheckAction(platform);
      setOpen(false);
      notify(res.ok ? { message: `${label} check started. Results appear here in a few minutes; refresh to see them.` } : { tone: "error", message: res.message });
      if (res.ok) router.refresh();
    });

  return (
    <>
      <Button size="sm" variant="primary" onClick={() => setOpen(true)} disabled={running || !promptCount} loading={pending}>
        <Play className="size-4" aria-hidden />
        {running ? "Check running…" : `Run ${label} check now`}
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={run}
        loading={pending}
        tone="warning"
        title={`Run the ${label} check?`}
        description={`Asks ${label} all ${promptCount} active prompts ${COST[platform] ?? ""} and takes a few minutes. After this first run it repeats automatically (interval in Settings).`}
        confirmLabel="Run now"
      />
    </>
  );
}
