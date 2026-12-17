import Link from "next/link";
import { Ban, Bot, ListChecks, PhoneCall, Settings, Tags, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { AI_AGENT_PATH, CALL_STATUSES, CRM_STATUSES, FOLLOWUPS, INTEREST_LEVELS, PRIORITIES, aiAgentRights, blockReason } from "@/lib/content/admin/ai-agent";
import { agentCalls, agentConfigured, agentDashboard, agentDnc, agentLeads, agentOffers, agentSettings } from "@/lib/services/admin/ai-agent";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form";
import { LinkTabs, Notice, PageHeader, StatCard, StatGrid } from "@/components/ui/page";
import { ErrorState, PermissionDenied } from "@/components/ui/states";
import { formatINR, formatNumber } from "@/lib/format";
import { AiAgentHeaderActions } from "@/components/admin/crm/ai-agent/header-actions";
import { AiLeadsTable } from "@/components/admin/crm/ai-agent/leads-table";
import { AiCallsTable } from "@/components/admin/crm/ai-agent/calls-table";
import { AiDncAddForm, AiDncTable } from "@/components/admin/crm/ai-agent/dnc-panel";
import { AiSettingsForm } from "@/components/admin/crm/ai-agent/settings-form";
import { AiOffersPanel } from "@/components/admin/crm/ai-agent/offers-panel";
import { duration } from "@/components/admin/crm/ai-agent/format";

export const metadata = { title: "AI Sales Calls" };

/*
 * CRM > Telesales > AI Sales Calls: the AI Calling Agent (separate service, own database,
 * reads the CRM sheet read-only). Tabs: CRM Leads (call with AI, consent, do-not-call),
 * AI Calls (recording, conversation, lookups, checks, review), Offers & prices (live price check, offer
 * ladder), Do-not-call, Settings.
 * Deep link for one lead's AI calls: /admin/crm/ai-agent?tab=calls&lead=<crm lead id>.
 */

const TABS = ["leads", "calls", "offers", "dnc", "settings"];
const PAGE = 50;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const one = (v) => String((Array.isArray(v) ? v[0] : v) ?? "");
const pick = (v, allowed) => (allowed.includes(v) ? v : "");

function hrefWith(base, patch) {
  const params = new URLSearchParams(Object.entries({ ...base, ...patch }).filter(([, v]) => v !== "" && v != null && v !== 0));
  const qs = params.toString();
  return qs ? `${AI_AGENT_PATH}?${qs}` : AI_AGENT_PATH;
}

function Pager({ page, hasNext, total, href }) {
  if (page <= 1 && !hasNext) return null;
  return (
    <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-sm">
      <span className="text-ink-muted tabular">
        Page {page}
        {total != null ? ` of ${Math.max(1, Math.ceil(total / PAGE))}` : ""}
      </span>
      <span className="flex gap-2">
        {page > 1 && (
          <Link href={href(page - 1)} className="rounded-lg border border-line-strong px-3 py-1 hover:bg-surface-muted">
            Previous
          </Link>
        )}
        {hasNext && (
          <Link href={href(page + 1)} className="rounded-lg border border-line-strong px-3 py-1 hover:bg-surface-muted">
            Next
          </Link>
        )}
      </span>
    </div>
  );
}

/** Plain GET form: filters stay in the URL (shareable, back button works). */
function FilterForm({ tab, children, clearHref }) {
  return (
    <form method="get" action={AI_AGENT_PATH} className="flex flex-wrap items-end gap-3 border-b border-line px-4 py-3">
      <input type="hidden" name="tab" value={tab} />
      {children}
      <Button type="submit" variant="primary" size="md">
        Apply
      </Button>
      <Link href={clearHref} className="inline-flex h-9 items-center px-2 text-sm text-ink-soft hover:text-ink">
        Clear
      </Link>
    </form>
  );
}

function agentError(error, what) {
  const description =
    error?.code === "NOT_CONFIGURED"
      ? "The AI calling agent is not connected to this admin panel yet."
      : `Could not load ${what}: ${error?.message || "the AI calling agent did not answer"}. Refresh the page to try again.`;
  return <ErrorState title="AI calling agent not available" description={description} className="rounded-2xl border border-line bg-surface" />;
}

export default async function AiAgentPage({ searchParams }) {
  const user = await requireAdmin();
  const rights = aiAgentRights(user);
  if (!rights.view) {
    return (
      <>
        <PageHeader title="AI Sales Calls" />
        <PermissionDenied module="AI Sales Calls" />
      </>
    );
  }

  if (!agentConfigured()) {
    return (
      <>
        <PageHeader title="AI Sales Calls" description="Call CRM leads with the AI calling agent and see every call's recording, conversation and result." />
        <Notice tone="warning" title="The AI calling agent is not connected yet">
          {user.role.superAdmin
            ? "Set AI_AGENT_URL and AI_AGENT_API_KEY in this admin panel's environment (Dokploy) and redeploy."
            : "Ask a super admin to connect the AI calling agent."}
        </Notice>
      </>
    );
  }

  const sp = (await searchParams) ?? {};
  const tab = pick(one(sp.tab), TABS) || "leads";
  const page = Math.max(1, Math.min(1000, Number.parseInt(one(sp.page), 10) || 1));
  const offset = (page - 1) * PAGE;

  // filters of each tab (only the active tab's are read)
  const f = {
    q: one(sp.q).trim().slice(0, 80),
    status: one(sp.status),
    priority: pick(one(sp.priority), PRIORITIES),
    followup: pick(one(sp.followup), FOLLOWUPS.map((x) => x.value)),
    callStatus: pick(one(sp.status), CALL_STATUSES.map((x) => x.value)),
    interest: pick(one(sp.interest), INTEREST_LEVELS.map((x) => x.value)),
    from: DAY.test(one(sp.from)) ? one(sp.from) : "",
    to: DAY.test(one(sp.to)) ? one(sp.to) : "",
    lead: /^\d{1,12}$/.test(one(sp.lead)) ? one(sp.lead) : "",
  };
  const crmStatus = pick(f.status, CRM_STATUSES);

  const settle = (p) => p.then((data) => ({ data }), (error) => ({ error }));
  const [dash, main, settings] = await Promise.all([
    settle(agentDashboard(user)),
    settle(
      tab === "leads"
        ? agentLeads(user, { search: f.q, crmStatus, priority: f.priority, followup: f.followup, createdFrom: f.from, createdTo: f.to, limit: PAGE, offset })
        : tab === "calls"
          ? agentCalls(user, { status: f.callStatus, interest: f.interest, dateFrom: f.from, dateTo: f.to, crmLeadId: f.lead, limit: PAGE, offset })
          : tab === "dnc"
            ? agentDnc(user, { search: f.q, limit: PAGE, offset })
            : tab === "offers"
              ? agentOffers(user)
              : agentSettings(user),
    ),
    tab === "leads" ? settle(agentSettings(user)) : null,
  ]);

  const d = dash.data;
  const today = d?.today ?? {};
  const stopped = Boolean(d?.emergency_stop);
  const topBlock = Object.entries(d?.blocked_reasons ?? {})[0];
  const budget = Number(d?.daily_budget_inr) || 0;
  const requireConsent = String(settings?.data?.settings?.find((s) => s.key === "require_consent")?.value ?? "1") === "1";

  const base = { tab };
  const tabs = [
    { value: "leads", label: "CRM Leads", icon: Users, href: hrefWith({}, { tab: "leads" }) },
    { value: "calls", label: "AI Calls", icon: PhoneCall, href: hrefWith({}, { tab: "calls" }), count: today.placed || undefined },
    { value: "offers", label: "Offers & prices", icon: Tags, href: hrefWith({}, { tab: "offers" }) },
    { value: "dnc", label: "Do-not-call", icon: Ban, href: hrefWith({}, { tab: "dnc" }) },
    { value: "settings", label: "Settings", icon: Settings, href: hrefWith({}, { tab: "settings" }) },
  ];

  return (
    <>
      <PageHeader
        title="AI Sales Calls"
        description="Call CRM leads with the AI calling agent and see every call's recording, conversation and result. The CRM itself is never changed by the agent."
        meta={
          d && (
            <>
              {stopped ? <Badge tone="danger" dot>Emergency stop ON</Badge> : <Badge tone="success" dot>Calling on</Badge>}
              <Badge tone="neutral">Hours {d.call_window}</Badge>
              <Badge tone={d.live_script ? "brand" : "warning"}>
                <Bot className="mr-0.5 inline size-3.5" aria-hidden />
                {d.live_script ? `Script ${d.live_script}` : "No live script"}
              </Badge>
            </>
          )
        }
        actions={<AiAgentHeaderActions stopped={stopped} canStop={rights.edit} canResume={rights.manage} />}
      />

      <div className="space-y-4">
        {stopped && (
          <Notice tone="danger" title="Emergency stop is ON">
            No new AI calls are placed. {rights.manage ? "Use Resume calling when it is safe." : "Only a super admin can resume calling."}
          </Notice>
        )}
        {dash.error ? (
          <Notice tone="warning">Today&apos;s numbers could not be loaded: {dash.error.message}</Notice>
        ) : (
          <StatGrid>
            <StatCard label="Calls placed today" value={formatNumber(today.placed)} hint={today.active ? `${today.active} running now` : "none running"} icon={PhoneCall} />
            <StatCard label="Answered" value={formatNumber(today.answered)} hint={today.avg_talk_seconds ? `avg talk ${duration(today.avg_talk_seconds)}` : undefined} tone="success" icon={ListChecks} />
            <StatCard label="Not answered / busy" value={formatNumber(today.not_answered)} hint={today.failed ? `${today.failed} failed` : undefined} tone="warning" />
            <StatCard label="Interested (high)" value={formatNumber(d.interested_high)} hint={`${formatNumber(d.wants_human)} want a person`} tone="success" />
            <StatCard label="Opted out" value={formatNumber(today.opted_out)} tone="danger" />
            <StatCard label="Blocked (not placed)" value={formatNumber(today.blocked)} hint={topBlock ? `mostly: ${blockReason(topBlock[0])}` : undefined} tone="neutral" />
            <StatCard label="Cost today" value={formatINR(today.cost)} hint={budget ? `of ${formatINR(budget)} daily budget` : "no daily budget set"} tone={budget && today.cost >= budget ? "danger" : "info"} />
          </StatGrid>
        )}

        <LinkTabs tabs={tabs} active={tab} />

        {tab === "leads" && (
          <Card className="min-w-0">
            <CardHeader title="CRM Leads" description="The CRM lead sheet (read-only) with each lead's AI calling status. Call a lead, record consent or block a number." />
            <FilterForm tab="leads" clearHref={hrefWith({}, { tab: "leads" })}>
              <Field label="Search" className="w-56">
                <Input name="q" defaultValue={f.q} placeholder="Name, code, mobile, crop…" maxLength={80} />
              </Field>
              <Field label="CRM status" className="w-44">
                <Select name="status" defaultValue={crmStatus} options={CRM_STATUSES} placeholder="All" />
              </Field>
              <Field label="Priority" className="w-32">
                <Select name="priority" defaultValue={f.priority} options={PRIORITIES} placeholder="All" />
              </Field>
              <Field label="Follow-up" className="w-36">
                <Select name="followup" defaultValue={f.followup} options={FOLLOWUPS} placeholder="Any" />
              </Field>
              <Field label="Created from" className="w-40">
                <Input type="date" name="from" defaultValue={f.from} />
              </Field>
              <Field label="to" className="w-40">
                <Input type="date" name="to" defaultValue={f.to} />
              </Field>
            </FilterForm>
            {main.error ? (
              agentError(main.error, "the CRM leads")
            ) : (
              <>
                {requireConsent && <p className="border-b border-line px-4 py-2 text-xs text-ink-muted">Only leads with recorded consent can be called (Settings → require consent).</p>}
                <AiLeadsTable leads={main.data.leads ?? []} canEdit={rights.edit} requireConsent={requireConsent} />
                <Pager
                  page={page}
                  hasNext={(main.data.leads ?? []).length === PAGE}
                  href={(p) => hrefWith(base, { q: f.q, status: crmStatus, priority: f.priority, followup: f.followup, from: f.from, to: f.to, page: p > 1 ? p : "" })}
                />
              </>
            )}
          </Card>
        )}

        {tab === "calls" && (
          <Card className="min-w-0">
            <CardHeader
              title={f.lead ? `AI calls of CRM lead #${f.lead}` : "AI Calls"}
              description="Newest first. Click a call for its recording, conversation, saved fields, automatic checks and review."
              actions={
                f.lead ? (
                  <Link href={hrefWith({}, { tab: "calls" })} className="text-sm font-medium text-brand-700 hover:underline">
                    Show all calls
                  </Link>
                ) : null
              }
            />
            <FilterForm tab="calls" clearHref={hrefWith({}, { tab: "calls", lead: f.lead })}>
              {f.lead && <input type="hidden" name="lead" value={f.lead} />}
              <Field label="Result" className="w-48">
                <Select name="status" defaultValue={f.callStatus} options={CALL_STATUSES} placeholder="All" />
              </Field>
              <Field label="Interest" className="w-36">
                <Select name="interest" defaultValue={f.interest} options={INTEREST_LEVELS} placeholder="Any" />
              </Field>
              <Field label="From" className="w-40">
                <Input type="date" name="from" defaultValue={f.from} />
              </Field>
              <Field label="to" className="w-40">
                <Input type="date" name="to" defaultValue={f.to} />
              </Field>
            </FilterForm>
            {main.error ? (
              agentError(main.error, "the AI calls")
            ) : (
              <>
                <AiCallsTable calls={main.data.calls ?? []} canEdit={rights.edit} />
                <Pager
                  page={page}
                  total={main.data.total}
                  hasNext={offset + PAGE < (main.data.total ?? 0)}
                  href={(p) => hrefWith(base, { status: f.callStatus, interest: f.interest, from: f.from, to: f.to, lead: f.lead, page: p > 1 ? p : "" })}
                />
              </>
            )}
          </Card>
        )}

        {tab === "dnc" && (
          <Card className="min-w-0">
            <CardHeader
              title={`Do-not-call list${main.data?.total != null ? ` · ${formatNumber(main.data.total)}` : ""}`}
              description="The AI agent never calls these numbers. Customers who say no on a call are added automatically. Numbers are shown masked."
            />
            {rights.edit && <AiDncAddForm />}
            <FilterForm tab="dnc" clearHref={hrefWith({}, { tab: "dnc" })}>
              <Field label="Find a number" className="w-56">
                <Input name="q" defaultValue={f.q} inputMode="numeric" placeholder="Last digits of the mobile" maxLength={14} />
              </Field>
            </FilterForm>
            {main.error ? (
              agentError(main.error, "the do-not-call list")
            ) : (
              <>
                <AiDncTable entries={main.data.entries ?? []} canRemove={rights.manage} />
                <Pager page={page} total={main.data.total} hasNext={offset + PAGE < (main.data.total ?? 0)} href={(p) => hrefWith(base, { q: f.q, page: p > 1 ? p : "" })} />
              </>
            )}
          </Card>
        )}

        {tab === "offers" && (
          <Card className="min-w-0">
            <CardHeader
              title="Offers & prices"
              description="Live CRM prices the agent quotes, and the only concessions it may give. Only a super admin can create or switch on offers."
            />
            {main.error ? agentError(main.error, "the offers") : <AiOffersPanel offers={main.data.offers ?? []} enabled={Boolean(main.data.offers_enabled)} canManage={rights.manage} />}
          </Card>
        )}

        {tab === "settings" && (
          <Card className="min-w-0">
            <CardHeader title="Calling settings" description="When and how much the AI agent may call. Every change is saved in the agent's audit log with your name." />
            {main.error ? agentError(main.error, "the settings") : <AiSettingsForm settings={main.data.settings ?? []} canManage={rights.manage} />}
          </Card>
        )}
      </div>
    </>
  );
}
