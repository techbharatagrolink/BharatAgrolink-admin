"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { Input, Select } from "@/components/ui/form";
import { SmartSearchField } from "@/components/ui/smart-search-field";

/** Filters of the Agent Activity report: date (typeable, follows the top-bar date), agent, search. All in the URL. */
export function AgentActivityFilters({ from, to, agentId = "", q = "", agents = [] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [text, setText] = useState(q);

  const go = (patch) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, String(v));
      else next.delete(k);
    }
    next.delete("page");
    router.replace(`${pathname}?${next}`, { scroll: false });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <DateRangePicker size="sm" label="Date" from={from} to={to} placeholder="All dates · type a date" onChange={({ from: f, to: t }) => (f || t ? go({ from: f, to: t || f, range: "" }) : go({ from: "", to: "", range: "all" }))} className="w-64" />
      <Select aria-label="Agent" className="w-56" value={agentId} onChange={(e) => go({ agent: e.target.value })} placeholder="All agents" options={agents.map((a) => ({ value: String(a.agentId), label: a.agent }))} />
      <form
        className="relative min-w-48 flex-1"
        onSubmit={(e) => {
          e.preventDefault();
          go({ q: text.trim() });
        }}
      >
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
        <SmartSearchField value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text.trim() !== q && go({ q: text.trim() })} placeholder="Search customer, mobile, lead code, discussion… (Enter)" className="pl-8" aria-label="Search" />
      </form>
    </div>
  );
}
