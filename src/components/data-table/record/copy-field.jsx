"use client";

import { useCallback, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * A pop-up field value with a copy icon after it (same icon and tick as on the order page). Copies the text the
 * person sees. No icon for empty values ("—"), pictures-only values or very long text.
 */
export function CopyField({ label, children, className }) {
  const box = useRef(null);
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const setBoxRef = useCallback((node) => {
    box.current = node;
    if (!node) return;
    const value = String(node.innerText ?? "").replace(/\s+/g, " ").trim();
    const next = value && value !== "—" && value.length <= 300 ? value : "";
    setText((current) => (current === next ? current : next));
  }, []);
  const copy = async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  const Icon = copied ? Check : Copy;
  return (
    <span className={cn("flex min-w-0 items-start gap-1.5", className)}>
      <span ref={setBoxRef} className="min-w-0">
        {children}
      </span>
      {text ? (
        <button
          type="button"
          onClick={copy}
          title={copied ? "Copied" : `Copy ${label || "value"}`}
          aria-label={`Copy ${label || "value"}`}
          className={cn("mt-px inline-flex shrink-0 rounded p-0.5 text-ink-muted transition-colors hover:bg-brand-50 hover:text-brand-700", copied && "text-success-ink hover:text-success-ink")}
        >
          <Icon className="size-3.5" aria-hidden />
        </button>
      ) : null}
    </span>
  );
}
