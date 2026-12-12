"use client";

import { useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * A typed date box: DD-MM-YYYY, dashes added as you type, year stops at 4 digits, Backspace removes one
 * character at a time (the browser's own date box clears a whole part and lets the year run to 6 digits).
 * The calendar button still opens the browser's date picker. Value in and out is "YYYY-MM-DD" (or "").
 *   <DateField value={iso} onChange={(iso) => …} min="2026-01-01" max="2026-12-31" name="from" />
 */

const toText = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "";
};

/** Digits -> "DD-MM-YYYY" as far as typed (at most 8 digits). */
const mask = (raw) => {
  const d = String(raw).replace(/\D/g, "").slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join("-");
};

/** "DD-MM-YYYY" -> "YYYY-MM-DD" when it is a real date, else null. */
const toIso = (text) => {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(text);
  if (!m) return null;
  const [, dd, mm, yyyy] = m;
  const date = new Date(Date.UTC(+yyyy, +mm - 1, +dd));
  if (date.getUTCFullYear() !== +yyyy || date.getUTCMonth() !== +mm - 1 || date.getUTCDate() !== +dd) return null;
  return `${yyyy}-${mm}-${dd}`;
};

export function DateField({ value = "", onChange, min, max, name, id, disabled, className, placeholder = "DD-MM-YYYY", "aria-label": ariaLabel }) {
  const pickerRef = useRef(null);
  const [text, setText] = useState(() => toText(value));
  const [seen, setSeen] = useState(value);
  // A new value from outside (reset, reload) replaces what is shown; one we just sent out matches the text and is kept.
  if (value !== seen) {
    setSeen(value);
    if (toIso(text) !== value) setText(toText(value));
  }

  const iso = toIso(text);
  const outOfRange = iso && ((min && iso < min) || (max && iso > max));
  const invalid = (text.length === 10 && !iso) || outOfRange;

  const emit = (next) => onChange?.(next);

  return (
    <div
      className={cn(
        "relative flex h-9 w-full min-w-0 items-center rounded-lg border bg-surface text-sm focus-within:ring-2",
        invalid ? "border-danger-ink focus-within:ring-danger-ink/20" : "border-line-strong focus-within:border-brand-600 focus-within:ring-brand-600/15",
        disabled && "opacity-60",
        className,
      )}
    >
      {name && <input type="hidden" name={name} value={iso ?? (text ? "" : value)} />}
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        placeholder={placeholder}
        value={text}
        maxLength={10}
        onChange={(e) => {
          const next = mask(e.target.value);
          setText(next);
          if (!next) emit("");
          else {
            const nextIso = toIso(next);
            if (nextIso && !((min && nextIso < min) || (max && nextIso > max))) emit(nextIso);
          }
        }}
        className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-ink tabular placeholder:text-ink-muted focus:outline-none"
        title={invalid ? (outOfRange ? "Date is outside the allowed range" : "Not a real date") : "Type DD-MM-YYYY"}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          const el = pickerRef.current;
          if (!el) return;
          try {
            el.showPicker();
          } catch {
            el.focus();
          }
        }}
        className="mr-1 flex size-7 shrink-0 items-center justify-center rounded text-ink-muted hover:bg-surface-muted hover:text-brand-700"
        aria-label="Open calendar"
      >
        <CalendarDays className="size-4" aria-hidden />
      </button>
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden
        value={iso ?? value ?? ""}
        min={min || "1900-01-01"}
        max={max || "9999-12-31"}
        onChange={(e) => {
          setText(toText(e.target.value));
          emit(e.target.value);
        }}
        className="pointer-events-none absolute right-0 bottom-0 h-0 w-0 opacity-0"
      />
    </div>
  );
}
