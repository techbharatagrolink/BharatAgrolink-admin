"use client";

import { useEffect, useState } from "react";

/**
 * User Manual "On this page" list in the Seller Agreement palette: gold numbers, navy-grey titles, gold hover,
 * and the section being read marked in navy with a gold bar (follows the scroll).
 * groups: [{ title, items: [{ id, mark, label }] }]
 */
export function ManualToc({ groups }) {
  const ids = groups.flatMap((g) => g.items.map((i) => i.id));
  const [active, setActive] = useState(null);

  useEffect(() => {
    const nodes = ids.map((id) => document.getElementById(id)).filter(Boolean);
    if (!nodes.length) return undefined;
    // The section whose top has most recently passed the upper third of the window is the one being read.
    const pick = () => {
      const line = window.innerHeight * 0.3;
      let current = nodes[0].id;
      for (const node of nodes) if (node.getBoundingClientRect().top <= line) current = node.id;
      setActive(current);
    };
    pick();
    window.addEventListener("scroll", pick, { passive: true });
    window.addEventListener("resize", pick);
    return () => {
      window.removeEventListener("scroll", pick);
      window.removeEventListener("resize", pick);
    };
    // ids are derived from props that do not change while the page is open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <nav aria-label="Manual contents" className="text-[13.5px]">
      <p className="mb-4 text-[11px] font-semibold tracking-[.08em] text-[#5B5B5B] uppercase dark:text-ink-muted">On this page</p>
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-3 lg:block lg:space-y-5">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="mb-2 text-[11px] font-semibold tracking-[.06em] text-[#8A6D1D] uppercase dark:text-[#D9B46A]">{group.title}</p>
          <ol className="border-l border-[#DDD8CC] dark:border-line">
            {group.items.map((item) => {
              const on = item.id === active;
              return (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    aria-current={on ? "location" : undefined}
                    className={`-ml-px flex gap-2.5 border-l-2 py-[5px] pr-2 pl-3 leading-snug transition-colors ${
                      on
                        ? "border-[#8A6D1D] bg-[#F3F0E7] font-semibold text-[#1F3B57] dark:bg-surface-muted dark:text-[#9DB8D6]"
                        : "border-transparent text-[#3E4F61] hover:border-[#DDD8CC] hover:text-[#8A6D1D] dark:text-ink-soft dark:hover:text-[#D9B46A]"
                    }`}
                  >
                    <span className={`w-5 shrink-0 text-right tabular-nums ${on ? "text-[#8A6D1D] dark:text-[#D9B46A]" : "text-[#8A6D1D]/70 dark:text-[#D9B46A]/70"}`}>{item.mark}</span>
                    <span className="min-w-0">{item.label}</span>
                  </a>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
      </div>
    </nav>
  );
}
