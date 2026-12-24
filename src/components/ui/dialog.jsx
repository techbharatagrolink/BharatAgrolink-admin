"use client";

import { useEffect, useRef, useState } from "react";
import { useSafeId } from "@/lib/use-safe-id";
import { createPortal } from "react-dom";
import { AlertTriangle, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Field, Select, Textarea } from "./form";

function useModalBehaviour(open, onClose, panelRef) {
  // Latest onClose for the key handler below, without re-running that effect when the parent re-renders.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const focusable = () => panelRef.current?.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
    const first = focusable()?.[0];
    (first || panelRef.current)?.focus();
    const onKey = (event) => {
      // A dropdown inside the dialog that handled Escape (closed its list) marks it handled: keep the dialog open.
      if (event.key === "Escape" && !event.defaultPrevented) onCloseRef.current?.();
      if (event.key === "Tab") {
        const nodes = focusable();
        if (!nodes?.length) return;
        const firstNode = nodes[0];
        const lastNode = nodes[nodes.length - 1];
        if (event.shiftKey && document.activeElement === firstNode) {
          event.preventDefault();
          lastNode.focus();
        } else if (!event.shiftKey && document.activeElement === lastNode) {
          event.preventDefault();
          firstNode.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open, panelRef]); // onClose intentionally omitted — accessed via ref to avoid re-triggering focus
}

function Portal({ children }) {
  if (typeof document === "undefined") return null;
  return createPortal(children, document.body);
}

/** noEnter: skip the entrance animation (a pop-up that replaces its own loading skeleton must not "pop" twice). */
export function Dialog({ open, onClose, title, description, children, footer, size = "md", noEnter = false }) {
  const panelRef = useRef(null);
  const titleId = useSafeId();
  useModalBehaviour(open, onClose, panelRef);
  if (!open) return null;
  const widths = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl", "2xl": "max-w-6xl", wide: "max-w-[92vw]" };
  return (
    <Portal>
      <div className="fixed inset-0 z-[60] flex items-end justify-center p-0 sm:items-center sm:p-4">
        <div className={cn("absolute inset-0 bg-[#0b1220]/45 backdrop-blur-[1px]", !noEnter && "animate-in duration-200 fade-in-0 motion-reduce:animate-none")} onClick={onClose} aria-hidden />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={cn("relative flex max-h-[92vh] w-full min-w-0 max-w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-[var(--shadow-pop)] sm:rounded-xl", !noEnter && "animate-in duration-200 fade-in-0 slide-in-from-bottom-6 motion-reduce:animate-none sm:zoom-in-95 sm:slide-in-from-bottom-2", widths[size])}
        >
          <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
            <div className="min-w-0">
              <h2 id={titleId} className="break-words text-section font-semibold text-ink">
                {title}
              </h2>
              {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
            </div>
            <Button variant="ghost" size="icon-sm" className="max-sm:h-11 max-sm:w-11" onClick={onClose} aria-label="Close dialog">
              <X className="size-4" />
            </Button>
          </div>
          <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="ba-phone-actions flex flex-wrap justify-end gap-2 border-t border-line bg-surface-muted px-5 py-3">{footer}</div>}
        </div>
      </div>
    </Portal>
  );
}

export function Drawer({ open, onClose, title, description, children, footer, width = "max-w-xl" }) {
  const panelRef = useRef(null);
  const titleId = useSafeId();
  useModalBehaviour(open, onClose, panelRef);
  if (!open) return null;
  return (
    <Portal>
      <div className="fixed inset-0 z-[60]">
        <div className="absolute inset-0 animate-in bg-[#0b1220]/45 backdrop-blur-[1px] duration-200 fade-in-0 motion-reduce:animate-none" onClick={onClose} aria-hidden />
        <aside
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={cn("absolute inset-y-0 right-0 flex w-full animate-in flex-col border-l duration-300 slide-in-from-right motion-reduce:animate-none border-line bg-surface shadow-[var(--shadow-pop)]", width)}
        >
          <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
            <div className="min-w-0">
              <h2 id={titleId} className="truncate text-section font-semibold text-ink">
                {title}
              </h2>
              {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
            </div>
            <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close panel">
              <X className="size-4" />
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="ba-phone-actions flex flex-wrap justify-end gap-2 border-t border-line bg-surface-muted px-5 py-3">{footer}</div>}
        </aside>
      </div>
    </Portal>
  );
}

/**
 * Confirmation for destructive or sensitive actions. `requireReason` forces an
 * audit reason (payouts, refunds, price and permission changes).
 */
/** `reasonOptions` (non-empty) turns the reason box into a pick list of predefined reasons, as the PHP reject dropdowns. */
export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel = "Confirm", tone = "danger", requireReason = false, reasonOptions, loading = false }) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const pick = Array.isArray(reasonOptions) && reasonOptions.length > 0;
  const invalid = requireReason && (pick ? !reason.trim() : reason.trim().length < 5);
  const close = () => {
    setReason("");
    setTouched(false);
    onClose?.();
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            loading={loading}
            onClick={() => {
              setTouched(true);
              if (invalid) return;
              onConfirm?.(reason.trim());
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex gap-3">
        <span className={cn("mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full", tone === "danger" ? "bg-danger-bg text-danger-ink" : "bg-warning-bg text-warning-ink")}>
          <AlertTriangle className="size-4.5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          {description && <p className="text-sm text-ink-soft">{description}</p>}
          {requireReason && pick && (
            <Field label="Reject reason" required error={touched && invalid ? "Please select a reason." : null}>
              {({ id, invalid: bad, describedBy }) => (
                <Select id={id} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={bad || undefined} aria-describedby={describedBy} options={reasonOptions} placeholder="Select Reject Reason" />
              )}
            </Field>
          )}
          {requireReason && !pick && (
            <Field label="Reason (saved in the audit log)" required error={touched && invalid ? "Please enter a reason of at least 5 characters." : null}>
              {({ id, invalid: bad, describedBy }) => (
                <Textarea id={id} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={bad || undefined} aria-describedby={describedBy} rows={3} placeholder="Why is this change being made?" />
              )}
            </Field>
          )}
        </div>
      </div>
    </Dialog>
  );
}
