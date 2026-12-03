import Link from "next/link";
import { notFound } from "next/navigation";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { DISPOSITIONS, getLead, getLeadProfile, LEAD_STATUSES } from "@/lib/services/admin/pipeline";
import { leadAttachments, leadChat } from "@/lib/services/admin/crm-sheet";
import { formatDateTime, formatINR } from "@/lib/format";
import { DescriptionList, PageHeader, Timeline } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { PermissionDenied } from "@/components/ui/states";
import { LeadActivityForm } from "@/components/admin/workflows/lead-activity-form";
import { LeadRecordPanels } from "@/components/admin/crm/lead-record-panels";
import { LeadEngagementCard } from "@/components/admin/crm/lead-engagement-card";
import { ProfileBody, ProfileError } from "@/components/admin/crm/customer-profile-modal";

export async function generateMetadata({ params }) {
  const { id } = await params;
  return { title: `Lead ${id}` };
}

const duration = (sec) => (sec ? `${Math.floor(sec / 60)}m ${sec % 60}s` : "No connect");

/** Krishi Salahkar (AI agronomist): AI summary of every chat and voice call this mobile had with it. */
function AgronomistCard({ card }) {
  return (
    <Card>
      <CardHeader
        title="Krishi Salahkar (AI) chats"
        description={card ? `${card.chats} chat${card.chats === 1 ? "" : "s"} · ${card.messages} farmer messages · AI summary of all of them` : "AI agronomist on the website"}
      />
      <CardBody>
        {card ? (
          <DescriptionList
            columns={2}
            items={[
              { label: "Chat summary", value: card.summary || card.note || "—" },
              { label: "Problem", value: card.problem || "—" },
              { label: "Product interest", value: card.productInterest || "—" },
              { label: "Products suggested by AI", value: card.productsRecommended || "—" },
              { label: "Crop", value: [card.crop, card.season].filter(Boolean).join(" · ") || "—" },
              { label: "AI priority", value: card.priority ? <span title={card.priorityReason}><StatusBadge status={card.priority} /></span> : "—" },
              { label: "Last farmer message", value: card.lastMessage || "—" },
              { label: "Last chat", value: formatDateTime(card.lastMessageAt) },
              { label: "Note for sales", value: card.note || "—" },
            ]}
          />
        ) : (
          <p className="text-sm text-ink-muted">This number has not used the AI agronomist yet.</p>
        )}
      </CardBody>
    </Card>
  );
}

export default async function LeadDetailPage({ params }) {
  const { id } = await params;
  const { user, allowed } = await checkPermission("crm.leads");
  if (!allowed) return (<><PageHeader title="Lead details" /><PermissionDenied module="CRM leads" /></>);
  const data = await getLead(id, user);
  if (!data) notFound();
  const { lead } = data;
  const canEdit = can(user, "crm.leads", "edit");
  const [chat, attachments, profile] = await Promise.all([
    leadChat(id, user).catch(() => ({ messages: [] })),
    leadAttachments(id, user).catch(() => []),
    // the same customer profile the lead sheet shows in its pop-up (risk, location, area farm profile, segments, source)
    getLeadProfile(id, user).catch((error) => ({ error: error?.message || "Could not load the customer profile." })),
  ]);

  return (
    <>
      <PageHeader
        title={lead.name}
        description={[lead.code || lead.id, [lead.crop, lead.acreage != null ? `${lead.acreage} acre` : null].filter(Boolean).join(", "), [lead.city, lead.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
        meta={
          <>
            <StatusBadge status={lead.status} />
            <StatusBadge status={lead.priority} />
            {lead.overdue && <Badge tone="danger">Follow-up overdue</Badge>}
          </>
        }
        actions={
          lead.mobile ? (
            <Link href={`/admin/crm/customer-360/by-mobile?mobile=${encodeURIComponent(lead.mobile)}`} className="inline-flex h-9 items-center rounded-lg border border-line-strong px-3 text-sm font-medium text-brand-700 hover:bg-surface-muted">
              Customer 360
            </Link>
          ) : null
        }
      />
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="min-w-0 space-y-4 xl:col-span-2">
          <Card>
            <CardHeader title="Customer profile" description="Risk status, location, farm and area profile (Crop Master), segments and acquisition source" />
            <CardBody>{profile?.error || !profile ? <ProfileError title="Customer profile unavailable" message={profile?.error || "No profile for this lead."} /> : <ProfileBody data={profile} compact />}</CardBody>
          </Card>
          <Card>
            <CardHeader title="Lead" />
            <CardBody>
              <DescriptionList
                columns={3}
                items={[
                  { label: "WhatsApp No.", value: lead.mobile ? <a href={`tel:+91${lead.mobile}`} className="font-mono text-brand-700 hover:underline">{lead.mobile}</a> : "—" },
                  { label: "Customer type", value: lead.customerType || "Farmer" },
                  { label: "Source", value: lead.source },
                  { label: "Assigned to", value: lead.assignedTo },
                  { label: "Call attempts", value: lead.attempts },
                  { label: "Last call", value: formatDateTime(lead.lastCallAt) },
                  { label: "Next follow-up", value: formatDateTime(lead.nextFollowUp) },
                  { label: "Current crop", value: lead.crop || "—" },
                  { label: "Season", value: lead.season || "—" },
                  { label: "Next season crop", value: lead.nextSeasonCrop || "—" },
                  { label: "Product interest", value: lead.productInterest || "—" },
                  { label: "Stage", value: lead.stage || "—" },
                  { label: "Action type", value: lead.actionType || "—" },
                  { label: "Scheduled call", value: [formatDateTime(lead.scheduledCallDate), lead.scheduledCallTime].filter(Boolean).join(" ") || "—" },
                  { label: "Order value", value: lead.orderValue ? formatINR(lead.orderValue) : "—" },
                  { label: "System status", value: lead.systemStatus || "—" },
                  { label: "Created", value: formatDateTime(lead.createdAt) },
                  { label: "Last discussion", value: lead.lastNote || "—" },
                  { label: "Agent notes", value: lead.agentNotes || "—" },
                ]}
              />
            </CardBody>
          </Card>
          <AgronomistCard card={data.agronomist} />
          <LeadEngagementCard engagement={data.engagement} mobile={lead.mobile} />
          <LeadRecordPanels leadId={lead.id} mobile={lead.mobile} chat={chat} attachments={attachments} canEdit={canEdit} />
          <Card>
            <CardHeader title="Call history" description={`${data.activities.length} logged activities`} />
            <CardBody>
              <Timeline
                items={data.activities.map((a) => ({
                  id: a.id,
                  title: a.disposition,
                  description: [a.note, `${a.by} · ${duration(a.durationSec)}`].filter(Boolean).join(" — "),
                  meta: formatDateTime(a.at),
                  tone: ["Not reachable", "Switched off", "Wrong number"].includes(a.disposition) ? "warning" : undefined,
                }))}
              />
            </CardBody>
          </Card>
        </div>
        {canEdit && (
          <Card>
            <CardHeader title="Log a call" description="Updates status and follow-up; saved to the audit log." />
            <CardBody>
              <LeadActivityForm id={lead.id} status={lead.status} dispositions={DISPOSITIONS} statuses={LEAD_STATUSES} />
            </CardBody>
          </Card>
        )}
      </div>
    </>
  );
}
