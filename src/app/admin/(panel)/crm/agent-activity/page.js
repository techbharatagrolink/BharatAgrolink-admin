import Link from "next/link";
import { Suspense } from "react";
import { checkPermission } from "@/lib/auth/session";
import { crmAgentActivity } from "@/lib/services/admin/crm-sheet";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card, CardHeader } from "@/components/ui/card";
import { ApiUnavailable, PermissionDenied } from "@/components/ui/states";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AgentActivityFilters } from "@/components/admin/crm/agent-activity-filters";
import { LeadTimelinePane } from "@/components/admin/crm/lead-timeline-pane";

export const metadata = { title: "Agent Activity" };

/*
 * CRM > Agent Activity (its own section): which agent connected with which lead (API GET /admin/crm/agent-activity).
 * Agent cards: name, leads, the lead connected last and when. List, one row per agent + lead: agent, lead, last
 * discussion, date, time. Clicking a lead (?lead=<id>) shows that lead's activity timeline on the right
 * (LeadTimelinePane). Date (top-bar date), agent and search filters; export.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dateOf = (at) => (at ? `${at.slice(8, 10)} ${MONTHS[Number(at.slice(5, 7)) - 1]} ${at.slice(0, 4)}` : "");
const timeOf = (at) => {
  const [h, m] = String(at ?? "").slice(11, 16).split(":").map(Number);
  return Number.isFinite(h) ? `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}` : "";
};
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const istToday = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const one = (v) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function AgentActivityPage({ searchParams }) {
  const { user, allowed } = await checkPermission("crm");
  const { allowed: canOrder } = await checkPermission("orders", "add");
  if (!allowed) return (<><PageHeader title="Agent Activity" /><PermissionDenied module="CRM agent activity" /></>);
  const sp = (await searchParams) ?? {};
  const pickedFrom = DAY.test(one(sp.from)) ? one(sp.from) : "";
  const pickedTo = DAY.test(one(sp.to)) ? one(sp.to) : "";
  // × on the date box (?range=all): every date. Without it and without dates the API shows today.
  const allDates = !pickedFrom && !pickedTo && one(sp.range) === "all";
  const from = allDates ? "2020-01-01" : pickedFrom;
  const to = allDates ? istToday() : pickedTo;
  const agentId = /^\d+$/.test(one(sp.agent)) ? one(sp.agent) : "";
  const q = one(sp.q).slice(0, 80);
  const page = Number(one(sp.page)) || 1;

  let data;
  let all;
  try {
    [data, all] = await Promise.all([
      crmAgentActivity(user, { from, to, agentId, q, page }),
      // the agent list for the filter (every agent in the window, also while one is picked)
      agentId ? crmAgentActivity(user, { from, to, q }) : null,
    ]);
  } catch (error) {
    return (<><PageHeader title="Agent Activity" /><ApiUnavailable error={error} what="the agent activity" /></>);
  }
  const agents = (all ?? data)?.agents ?? [];
  const range = allDates ? "All dates" : data.from === data.to ? dateOf(data.from) : `${dateOf(data.from)} – ${dateOf(data.to)}`;
  const selected = /^\d+$/.test(one(sp.lead)) ? one(sp.lead) : "";
  const hrefWith = (patch) => {
    const base = { ...(allDates ? { range: "all" } : { from: data.from, to: data.to }), agent: agentId, q, page: data.page > 1 ? data.page : "", lead: selected, ...patch };
    return `/admin/crm/agent-activity?${new URLSearchParams(Object.entries(base).filter(([, v]) => v))}`;
  };
  const pageHref = (p) => hrefWith({ page: p > 1 ? p : "" });

  return (
    <>
      <PageHeader title="Agent Activity" description={`Which agent connected with which lead, the last discussion, date and time · ${range}`} />
      <div className="space-y-4">
        <Suspense>
          <AgentActivityFilters from={allDates ? "" : data.from} to={allDates ? "" : data.to} agentId={agentId} q={q} agents={agents} />
        </Suspense>

        {data.truncated && <Notice tone="warning">This date range has a lot of activity; the oldest part may be missing. Pick a shorter range for full numbers.</Notice>}

        {data.agents.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {data.agents.slice(0, 8).map((a) => (
              <div key={a.agentId} className={`rounded-xl border bg-surface px-3 py-2.5 ${String(a.agentId) === agentId ? "border-brand-600 ring-1 ring-brand-600/30" : "border-line"}`}>
                <Link href={hrefWith({ agent: String(a.agentId) === agentId ? "" : String(a.agentId), page: "", lead: "" })} className="block hover:text-brand-700" title="Show only this agent">
                  <p className="truncate text-sm font-semibold text-ink">{a.agent}</p>
                  <p className="text-xs text-ink-muted tabular">{a.leads} lead{a.leads === 1 ? "" : "s"} attended</p>
                </Link>
                <p className="mt-1.5 truncate text-xs text-ink-soft">
                  Last connected:{" "}
                  <Link href={hrefWith({ lead: String(a.lastLeadId) })} scroll={false} className="font-medium text-brand-700 hover:underline">{a.lastCustomer}</Link>
                </p>
                <p className="text-xs text-ink-muted tabular">{dateOf(a.lastAt)}, {timeOf(a.lastAt)}</p>
              </div>
            ))}
          </div>
        )}

        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <Card className="min-w-0">
            <CardHeader title={`Leads connected · ${data.total}`} description="Newest first. Click a lead to see its activity timeline on the right." />
            <MiniTable
              exportName={`agent-activity-${data.from}-${data.to}`}
              empty={`No agent connected with a lead on ${range}. Pick another date above.`}
              rows={data.rows.map((r) => ({ ...r, id: `${r.agentId}-${r.leadId}` }))}
              columns={[
                { key: "agent", label: "Agent", render: (r) => <span className="font-semibold whitespace-nowrap text-ink">{r.agent}</span> },
                {
                  key: "customer",
                  label: "Lead",
                  exportValue: (r) => `${r.customer} (${r.leadCode}, ${r.mobile})`,
                  render: (r) => (
                    <Link href={hrefWith({ lead: String(r.leadId) })} scroll={false} className={`block min-w-36 rounded-md px-1.5 py-0.5 -mx-1.5 ${String(r.leadId) === selected ? "bg-brand-50 ring-1 ring-brand-600/40" : "hover:bg-surface-muted"}`}>
                      <span className="font-medium text-brand-700">{r.customer}</span>
                      <span className="block text-xs text-ink-muted tabular">{r.leadCode} · {r.mobile}</span>
                    </Link>
                  ),
                },
                {
                  key: "lastDiscussion",
                  label: "Last discussion",
                  exportValue: (r) => r.lastDiscussion,
                  render: (r) => (r.lastDiscussion ? <span className="line-clamp-2 block max-w-md text-sm" title={r.lastDiscussion}>{r.lastDiscussion}</span> : <span className="text-ink-muted">{r.lastAction}</span>),
                },
                { key: "date", label: "Date", exportValue: (r) => r.lastAt.slice(0, 10), render: (r) => <span className="whitespace-nowrap tabular">{dateOf(r.lastAt)}</span> },
                { key: "time", label: "Time", exportValue: (r) => timeOf(r.lastAt), render: (r) => <span className="whitespace-nowrap tabular">{timeOf(r.lastAt)}</span> },
              ]}
            />
            {data.pageCount > 1 && (
              <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-sm">
                <span className="text-ink-muted tabular">Page {data.page} of {data.pageCount}</span>
                <span className="flex gap-2">
                  {data.page > 1 && <Link href={pageHref(data.page - 1)} className="rounded-lg border border-line-strong px-3 py-1 hover:bg-surface-muted">Previous</Link>}
                  {data.page < data.pageCount && <Link href={pageHref(data.page + 1)} className="rounded-lg border border-line-strong px-3 py-1 hover:bg-surface-muted">Next</Link>}
                </span>
              </div>
            )}
          </Card>

          <Suspense>
            <LeadTimelinePane canOrder={canOrder} />
          </Suspense>
        </div>
      </div>
    </>
  );
}
