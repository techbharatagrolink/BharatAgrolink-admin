"use client";

import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { useSafeId } from "@/lib/use-safe-id";
import { pointerMoved, useScrollActiveIntoView } from "@/lib/list-keys";
import { MAX_SEARCH, MIN_SEARCH, normalizeSearch, searchHint, searchProblem, searchValue } from "@/lib/smart-search";

/**
 * Drop-in smart search box for pages with their own search (a GET filter form, or a list filtered in the browser),
 * with the rules of lib/smart-search, like the main list search (filter-bar SearchInput):
 *   - a phone in any format is searched as its digits ("+91 98765-43210" -> 9876543210), on Enter and on leaving the box
 *   - under the box, while typing: how the text is read ("Mobile number …", "ID BA123", "Matching all words …")
 *   - a text that cannot find anything ("a", "--") says why, and a form will not submit it
 *   - with `suggest(q)` (async, returning { ok, items: [{ value, label, detail }] }): the matching records listed
 *     under the box as you type; picking one puts its value in the box and submits the form (uncontrolled)
 * Works uncontrolled (name + defaultValue, inside a <form>) or controlled (value + onChange, which receives the
 * event, as with <Input>). The hint floats under the box, so the page layout does not move.
 */
export function SmartSearchField({ value, defaultValue, onChange, onBlur, onKeyDown, onFocus, className, wrapperClassName, hint: showHint = true, suggest, ...props }) {
  const controlled = value !== undefined;
  const [own, setOwn] = useState(defaultValue ?? "");
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // suggestions for `found.q`; `found.error` when the lookup failed
  const [found, setFound] = useState({ q: "", items: [], error: null });
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const suggestTimer = useRef(null);
  const ask = useRef(0);
  const listId = useSafeId();
  useEffect(() => () => clearTimeout(suggestTimer.current), []);

  const text = normalizeSearch(controlled ? value : own);
  const problem = text ? searchProblem(text) : null;
  const hint = text && !problem ? searchHint(text) : null;
  const canSuggest = Boolean(suggest) && text.length >= MIN_SEARCH && !problem;
  const loading = canSuggest && found.q !== text;
  const items = canSuggest && found.q === text ? found.items : [];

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

  const lookUp = (raw) => {
    clearTimeout(suggestTimer.current);
    const q = normalizeSearch(raw);
    if (!suggest || q.length < MIN_SEARCH || searchProblem(q)) return;
    suggestTimer.current = setTimeout(async () => {
      const id = ++ask.current;
      let result;
      try {
        result = await suggest(q);
      } catch {
        result = { ok: false };
      }
      if (id !== ask.current) return; // a newer lookup is on its way
      setFound(result?.ok ? { q, items: result.items ?? [], error: null } : { q, items: [], error: result?.message || "Could not load suggestions." });
    }, 250);
  };

  const pick = (item) => {
    const input = inputRef.current;
    setOpen(false);
    setActive(-1);
    if (!input) return;
    if (controlled) {
      onChange?.({ target: { value: item.value, name: input.name }, currentTarget: { value: item.value, name: input.name } });
      return;
    }
    input.value = item.value;
    input.setCustomValidity("");
    setOwn(item.value);
    input.form?.requestSubmit();
  };

  // what shows under the box: a problem, the suggestions (with a "no matches" / error line), or the hint
  const message = problem
    ? { tone: "danger", text: problem }
    : found.error && found.q === text && canSuggest
      ? { tone: "danger", text: found.error }
      : canSuggest && !loading && !items.length
        ? { tone: "muted", text: `No matches for “${text}”.` }
        : showHint && hint
          ? { tone: "muted", text: hint }
          : null;
  const showPanel = focused && open && text.length > 0 && (Boolean(message) || loading || items.length > 0);
  useScrollActiveIntoView(listRef, active, showPanel);

  return (
    <div className={cn("relative min-w-0", wrapperClassName)}>
      <Input
        ref={inputRef}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        maxLength={MAX_SEARCH + 20}
        {...(suggest
          ? {
              role: "combobox",
              "aria-expanded": showPanel,
              "aria-controls": listId,
              "aria-autocomplete": "list",
              "aria-activedescendant": showPanel && items[active] ? `${listId}-${active}` : undefined,
            }
          : {})}
        {...props}
        {...(controlled ? { value } : { defaultValue })}
        aria-invalid={problem ? true : undefined}
        onChange={(e) => {
          if (!controlled) setOwn(e.target.value);
          // the browser blocks a form submit with this message
          e.target.setCustomValidity(normalizeSearch(e.target.value) ? searchProblem(e.target.value) || "" : "");
          setActive(-1);
          setOpen(true);
          lookUp(e.target.value);
          onChange?.(e);
        }}
        onKeyDown={(e) => {
          if ((e.key === "ArrowDown" || e.key === "ArrowUp") && items.length) {
            e.preventDefault();
            setOpen(true);
            // -1 is the box itself (Enter then searches what was typed)
            const step = e.key === "ArrowDown" ? 1 : -1;
            setActive((i) => {
              const next = i + step;
              return next >= items.length ? -1 : next < -1 ? items.length - 1 : next;
            });
          } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            if (showPanel && items[active]) {
              e.preventDefault();
              pick(items[active]);
              return;
            }
            setOpen(false);
            clean(e.currentTarget);
          } else if (e.key === "Escape" && showPanel) {
            e.preventDefault();
            setOpen(false);
          }
          onKeyDown?.(e);
        }}
        onFocus={(e) => {
          setFocused(true);
          setOpen(true);
          if (canSuggest && found.q !== text) lookUp(text);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          clean(e.currentTarget);
          onBlur?.(e);
        }}
        className={cn(problem && "border-danger focus:border-danger focus:ring-danger/20", className)}
      />
      {showPanel ? (
        <div
          id={listId}
          className="absolute inset-x-0 top-full z-40 mt-1 min-w-[16rem] overflow-hidden rounded-lg border border-line bg-surface shadow-lg"
          onMouseDown={(e) => e.preventDefault()}
        >
          {items.length > 0 && (
            <ul ref={listRef} role="listbox" aria-label="Suggestions" className="max-h-72 overflow-y-auto py-1">
              {items.map((item, i) => (
                <li
                  key={`${item.value}-${i}`}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  data-active={i === active || undefined}
                  onMouseMove={(e) => pointerMoved(e) && setActive(i)}
                  onClick={() => pick(item)}
                  className={cn("mx-1 flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-sm", i === active ? "bg-brand-50 text-ink" : "text-ink-soft")}
                >
                  <Search className="size-3.5 shrink-0 text-ink-muted" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{item.label ?? item.value}</span>
                    {item.detail && <span className="block truncate text-xs text-ink-muted">{item.detail}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {loading && !items.length && <p className="px-3 py-2 text-small text-ink-muted">Looking for “{text}”…</p>}
          {message && !(loading && !items.length && message.tone === "muted") && (
            <p
              role={message.tone === "danger" ? "alert" : "status"}
              className={cn("border-line px-3 py-2 text-xs", items.length > 0 && "border-t", message.tone === "danger" ? "text-danger-ink" : "text-ink-muted")}
            >
              {message.text}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
