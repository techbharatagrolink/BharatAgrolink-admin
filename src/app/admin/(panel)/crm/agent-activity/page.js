import Link from "next/link";
import { Suspense } from "react";
import { checkPermission } from "@/lib/auth/session";
import { crmAgentActivity } from "@/lib/services/admin/crm-sheet";
import { Notice, PageHeader } from "@/components/ui/page";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ApiUnavailable, PermissionDenied } from "@/components/ui/states";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AgentActivityFilters } from "@/components/admin/crm/agent-activity-filters";

export const metadata = { title: "Agent Activity" };

/*
 * CRM > Agent Activity: which agent attended which lead (API GET /admin/crm/agent-activity). One row per agent + lead:
 * agent, customer, the last action and its date and time, the call outcome, the last discussion, calls / discussions,
 * status, next follow-up, assigned agent. Agent cards on top; date (top-bar date), agent and search filters; export.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dateOf = (at) => (at ? `${at.slice(8, 10)} ${MONTHS[Number(at.slice(5, 7)) - 1]} ${at.slice(0, 4)}` : "");
const timeOf = (at) => {
  const [h, m] = String(at ?? "").slice(11, 16).split(":").map(Number);
  return Number.isFinite(h) ? `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}` : "";
};
const STATUS_TONE = { New: "info", Called: "neutral", Interested: "brand", "Follow Up": "warning", Converted: "success", "Not Interested": "danger" };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const one = (v) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function AgentActivityPage({ searchParams }) {
  const { user, allowed } = await checkPermission("crm");
  if (!allowed) return (<><PageHeader title="Agent Activity" /><PermissionDenied module="CRM agent activity" /></>);
  const sp = (await searchParams) ?? {};
  const from = DAY.test(one(sp.from)) ? one(sp.from) : "";
  const to = DAY.test(one(sp.to)) ? one(sp.to) : "";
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
  const range = data.from === data.to ? dateOf(data.from) : `${dateOf(data.from)} – ${dateOf(data.to)}`;
  const pageHref = (p) => {
    const next = new URLSearchParams(Object.entries({ from: data.from, to: data.to, agent: agentId, q, page: p > 1 ? p : "" }).filter(([, v]) => v));
    return `/admin/crm/agent-activity?${next}`;
  };

  return (
    <>
      <PageHeader title="Agent Activity" description={`Which agent attended which lead, the last discussion, date and time · ${range}`} />
      <div className="space-y-4">
        <Suspense>
          <AgentActivityFilters from={data.from} to={data.to} agentId={agentId} q={q} agents={agents} />
        </Suspense>

        {data.truncated && <Notice tone="warning">This date range has a lot of activity; the oldest part may be missing. Pick a shorter range for full numbers.</Notice>}

        {data.agents.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {data.agents.slice(0, 8).map((a) => (
              <Link
                key={a.agentId}
                href={`/admin/crm/agent-activity?${new URLSearchParams({ from: data.from, to: data.to, agent: String(a.agentId) })}`}
                className="rounded-xl border border-line bg-surface px-3 py-2.5 hover:border-brand-200"
              >
                <p className="truncate text-sm font-semibold text-ink">{a.agent}</p>
                <p className="text-xs text-ink-muted tabular">
                  {a.leads} lead{a.leads === 1 ? "" : "s"} · {a.calls} call{a.calls === 1 ? "" : "s"} · {a.discussions} discussion{a.discussions === 1 ? "" : "s"}
                </p>
                <p className="text-xs text-ink-muted">Last active {dateOf(a.lastAt)}, {timeOf(a.lastAt)}</p>
              </Link>
            ))}
          </div>
        )}

        <Card>
          <CardHeader title={`Leads attended · ${data.total}`} description="One row per agent and lead; newest first. Click a customer to open the lead." />
          <MiniTable
            exportName={`agent-activity-${data.from}-${data.to}`}
            columnsButton
            empty={`No agent attended a lead on ${range}. Pick another date above.`}
            rows={data.rows.map((r) => ({ ...r, id: `${r.agentId}-${r.leadId}` }))}
            columns={[
              { key: "agent", label: "Agent", render: (r) => <span className="font-semibold text-ink">{r.agent}</span> },
              {
                key: "customer",
                label: "Lead",
                exportValue: (r) => `${r.customer} (${r.leadCode})`,
                render: (r) => (
                  <span className="block min-w-40">
                    <Link href={`/admin/crm/leads?lead=${r.leadId}`} className="font-medium text-brand-700 hover:underline">{r.customer}</Link>
                    <span className="block text-xs text-ink-muted tabular">{r.leadCode} · {r.mobile}</span>
                  </span>
                ),
              },
              { key: "date", label: "Date", exportValue: (r) => r.lastAt.slice(0, 10), render: (r) => <span className="whitespace-nowrap tabular">{dateOf(r.lastAt)}</span> },
              { key: "time", label: "Time", exportValue: (r) => timeOf(r.lastAt), render: (r) => <span className="whitespace-nowrap tabular">{timeOf(r.lastAt)}</span> },
              {
                key: "lastAction",
                label: "Last action",
                exportValue: (r) => [r.lastAction, r.lastReason].filter(Boolean).join(" · "),
                render: (r) => (
                  <span className="block whitespace-nowrap">
                    {r.lastAction}
                    {r.lastReason && <span className="block text-xs text-ink-muted">{r.lastReason}</span>}
                  </span>
                ),
              },
              {
                key: "lastDiscussion",
                label: "Last discussion",
                exportValue: (r) => r.lastDiscussion,
                render: (r) => (r.lastDiscussion ? <span className="line-clamp-3 block max-w-sm text-sm" title={r.lastDiscussion}>{r.lastDiscussion}</span> : <span className="text-ink-muted">—</span>),
              },
              { key: "calls", label: "Calls", render: (r) => <span className="tabular">{r.calls}</span> },
              { key: "discussions", label: "Discussions", render: (r) => <span className="tabular">{r.discussions}</span> },
              { key: "status", label: "Status", exportValue: (r) => r.status, render: (r) => <Badge tone={STATUS_TONE[r.status] ?? "neutral"} dot>{r.status}</Badge> },
              { key: "nextFollowUp", label: "Next follow-up", exportValue: (r) => r.nextFollowUp ?? "", render: (r) => <span className="whitespace-nowrap tabular">{r.nextFollowUp ? dateOf(r.nextFollowUp) : "—"}</span> },
              { key: "assignedAgent", label: "Assigned to", render: (r) => r.assignedAgent || <span className="text-ink-muted">Not assigned</span>, exportValue: (r) => r.assignedAgent },
              { key: "source", label: "Source" },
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
      </div>
    </>
  );
}
