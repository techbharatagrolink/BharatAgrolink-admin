"use client";

import { useRef, useState } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import { pointerMoved, useScrollActiveIntoView } from "@/lib/list-keys";

/**
 * Help search (hero of Help & Guide and the User Manual): finds task guides, screens, business rules and
 * glossary terms, and jumps to their place in the manual. ↑ / ↓ move, Enter opens, Esc clears.
 * Results are plain <a> links so a jump inside the manual fires `hashchange` (the folded section opens).
 */

const ORDER = { Guide: 0, Screen: 1, Rule: 2, Term: 3 };
const LIMIT = 8;

function rank(items, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const scored = [];
  for (const item of items) {
    const title = item.title.toLowerCase();
    const rest = `${item.detail ?? ""} ${item.text ?? ""}`.toLowerCase();
    let score = 0;
    let all = true;
    for (const w of words) {
      if (title.startsWith(w)) score += 4;
      else if (title.includes(w)) score += 3;
      else if (rest.includes(w)) score += 1;
      else all = false;
    }
    if (all) scored.push({ item, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || ORDER[a.item.kind] - ORDER[b.item.kind] || a.item.title.localeCompare(b.item.title))
    .slice(0, LIMIT)
    .map((s) => s.item);
}

const KIND_STYLE = {
  Guide: "bg-[#8A6D1D] text-white",
  Screen: "bg-[#1F3B57] text-white dark:bg-[#9DB8D6] dark:text-[#152A3E]",
  Rule: "bg-[#F3F0E7] text-[#5B4A14] dark:bg-surface-muted dark:text-[#D9B46A]",
  Term: "bg-[#E6F2EC] text-[#0B5A38] dark:bg-surface-muted dark:text-[#5FD39B]",
};

export function HelpSearch({ items, placeholder = "Search guides, screens, rules and terms…" }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const listRef = useRef(null);
  const results = rank(items, query);
  const current = Math.min(active, results.length - 1);
  const show = open && query.trim().length > 0;
  useScrollActiveIntoView(listRef, current, show);

  const onKeyDown = (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!results.length) return;
      event.preventDefault();
      setOpen(true);
      setActive((current + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      listRef.current?.querySelector('[data-active="true"]')?.click();
    } else if (event.key === "Escape") {
      event.preventDefault();
      if (show) setOpen(false);
      else setQuery("");
    }
  };

  return (
    <div className="relative w-full max-w-[640px]" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-[#8A6D1D]" aria-hidden />
      <input
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label="Search the help"
        role="combobox"
        aria-expanded={show}
        aria-controls="help-search-results"
        aria-autocomplete="list"
        aria-activedescendant={show && results[current] ? `help-hit-${current}` : undefined}
        autoComplete="off"
        className="h-13 w-full rounded-xl border border-white/25 bg-white pr-4 pl-12 text-[15px] text-[#232323] placeholder:text-[#7A7A7A] focus:border-[#D9B46A] focus:ring-4 focus:ring-[#D9B46A]/30 focus:outline-none dark:bg-surface dark:text-ink [&::-webkit-search-cancel-button]:hidden"
      />
      {show && (
        <div className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-[#DDD8CC] bg-white text-left dark:border-line dark:bg-surface">
          {results.length ? (
            <ul ref={listRef} id="help-search-results" role="listbox" aria-label="Help results" className="max-h-[min(60vh,26rem)] overflow-y-auto p-1.5">
              {results.map((r, i) => (
                <li key={`${r.kind}-${r.title}-${r.href}`} id={`help-hit-${i}`} role="option" aria-selected={i === current}>
                  <a
                    href={r.href}
                    tabIndex={-1}
                    data-active={i === current || undefined}
                    onMouseMove={(e) => pointerMoved(e) && setActive(i)}
                    onClick={() => setOpen(false)}
                    className={`flex items-start gap-3 rounded-lg px-3 py-2.5 ${i === current ? "bg-[#F3F0E7] dark:bg-surface-muted" : ""}`}
                  >
                    <span className={`mt-0.5 w-14 shrink-0 rounded px-1.5 py-0.5 text-center text-[10.5px] font-bold tracking-wide uppercase ${KIND_STYLE[r.kind]}`}>{r.kind}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-[#1F3B57] dark:text-[#9DB8D6]">{r.title}</span>
                      {r.detail && <span className="block truncate text-[13px] text-[#5B5B5B] dark:text-ink-soft">{r.detail}</span>}
                    </span>
                    {i === current && <ArrowUpRight className="mt-1 size-4 shrink-0 text-[#8A6D1D]" aria-hidden />}
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-4 text-sm text-[#5B5B5B] dark:text-ink-soft">
              Nothing matches “{query.trim()}”. Try a screen name (Payouts), a task (approve) or a term (NDR).
            </p>
          )}
        </div>
      )}
    </div>
  );
}
