"use client";

import { useState } from "react";
import { Input } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { MAX_SEARCH, normalizeSearch, searchHint, searchProblem, searchValue } from "@/lib/smart-search";

/**
 * Drop-in smart search box for pages with their own search (a GET filter form, or a list filtered in the browser),
 * with the rules of lib/smart-search, like the main list search (filter-bar SearchInput):
 *   - a phone in any format is searched as its digits ("+91 98765-43210" -> 9876543210), on Enter and on leaving the box
 *   - under the box, while typing: how the text is read ("Mobile number …", "ID BA123", "Matching all words …")
 *   - a text that cannot find anything ("a", "--") says why, and a form will not submit it
 * Works uncontrolled (name + defaultValue, inside a <form>) or controlled (value + onChange, which receives the
 * event, as with <Input>). The hint floats under the box, so the page layout does not move.
 */
export function SmartSearchField({ value, defaultValue, onChange, onBlur, onKeyDown, onFocus, className, wrapperClassName, hint: showHint = true, ...props }) {
  const controlled = value !== undefined;
  const [own, setOwn] = useState(defaultValue ?? "");
  const [focused, setFocused] = useState(false);
  const text = normalizeSearch(controlled ? value : own);
  const problem = text ? searchProblem(text) : null;
  const hint = text && !problem ? searchHint(text) : null;
  const message = problem || (showHint ? hint : null);

  /** Put the cleaned value (phone digits) in the box before it is used. */
  const clean = (input) => {
    const next = searchValue(input.value);
    if (next === input.value || !input.value.trim()) return;
    if (controlled) {
      // controlled pages read e.target.value: give them the cleaned text
      onChange?.({ target: { value: next, name: input.name }, currentTarget: { value: next, name: input.name } });
    } else {
      input.value = next;
      setOwn(next);
    }
  };

  return (
    <div className={cn("relative min-w-0", wrapperClassName)}>
      <Input
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        maxLength={MAX_SEARCH + 20}
        {...props}
        {...(controlled ? { value } : { defaultValue })}
        aria-invalid={problem ? true : undefined}
        onChange={(e) => {
          if (!controlled) setOwn(e.target.value);
          // the browser blocks a form submit with this message
          e.target.setCustomValidity(normalizeSearch(e.target.value) ? searchProblem(e.target.value) || "" : "");
          onChange?.(e);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) clean(e.currentTarget);
          onKeyDown?.(e);
        }}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          clean(e.currentTarget);
          onBlur?.(e);
        }}
        className={cn(problem && "border-danger focus:border-danger focus:ring-danger/20", className)}
      />
      {focused && message ? (
        <p
          role={problem ? "alert" : "status"}
          className={cn(
            "absolute inset-x-0 top-full z-30 mt-1 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs",
            problem ? "text-danger-ink" : "text-ink-muted",
          )}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
