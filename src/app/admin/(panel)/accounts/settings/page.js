import { checkPermission } from "@/lib/auth/session";
import { getAudit, getBooksSettings, getRuleExceptions, getRules } from "@/lib/services/admin/finance-books";
import { DescriptionList, Notice, PageHeader } from "@/components/ui/page";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { LockDateForm } from "@/components/admin/finance/books/lock-date-form";
import { AutoPostForm } from "@/components/admin/finance/books/auto-post-form";
import { SettlementModeForm } from "@/components/admin/finance/books/settlement-mode-form";
import { BOOKS, BOOKS_PERMISSION, BooksTable, td, th } from "@/components/admin/finance/books/books-parts";

export const metadata = { title: "Transaction Locking" };

const ACTION_TONE = { post: "success", create: "info", reverse: "warning", void: "danger", lock: "warning", unlock: "neutral", settlement_mode: "warning", update: "info", approve: "success", auto_post_on: "success", auto_post_off: "warning" };

function summary(a) {
  const after = a.after && typeof a.after === "object" ? a.after : null;
  if (a.entity === "setting" && a.entityId === "auto_post_orders") return `Automatic order entries ${after?.autoPostOrders ? "on" : "off"}`;
  if (a.entity === "setting" && a.entityId === "settlement_mode") return `Settlement ${a.before?.mode ?? "direct"} → ${after?.mode ?? ""}${after?.escrowFrom ? ` from ${after.escrowFrom}` : ""}`;
  if (a.entity === "setting") return `Lock date ${a.before?.lockDate || "none"} → ${after?.lockDate || "none"}`;
  if (a.entity === "account") return after ? `${after.code} ${after.name}${after.isActive === false ? " (inactive)" : ""}` : "";
  if (a.entity === "item") return after ? `Item ${after.name ?? ""}${after.isActive === false ? " (inactive)" : ""}` : "";
  if (after?.reversedBy) return `Reversed by ${after.reversedBy} on ${after.date}`;
  if (after?.reverses) return `Reverses ${after.reverses}`;
  if (after?.total != null) return [`₹${after.total}`, after.lines != null && `${after.lines} lines`, after.source && `${after.source}${after.sourceRef ? ` ${after.sourceRef}` : ""}`].filter(Boolean).join(" · ");
  return "";
}

export default async function BooksSettingsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Transaction Locking" /><PermissionDenied module="Books" /></>);
  const params = await searchParams;
  const superAdmin = Boolean(user.role?.superAdmin);
  const [settings, audit, rules, exceptions] = await Promise.all([
    getBooksSettings(user), superAdmin ? getAudit(params, user) : Promise.resolve(null), getRules(user), getRuleExceptions(user),
  ]);
  const page = Number.parseInt(params.page, 10) > 0 ? Number.parseInt(params.page, 10) : 1;

  return (
    <>
      <PageHeader title="Transaction Locking" description="Close finished periods and see every change made to the books." />
      
      <Card className="mb-4">
        <CardHeader title="Period lock" description="Entries dated on or before the lock date cannot be posted or reversed. Corrections then go in an open period." />
        <div className="space-y-4 px-4 pb-4">
          {settings.ok ? (
            <>
              <DescriptionList
                items={[
                  { label: "Books start", value: settings.data.booksStart ? formatDate(settings.data.booksStart) : "—" },
                  { label: "Locked up to", value: settings.data.lockDate ? formatDate(settings.data.lockDate) : "Not locked" },
                ]}
              />
              {superAdmin ? <LockDateForm lockDate={settings.data.lockDate} /> : <p className="text-xs text-ink-muted">Only the Super Admin can change the lock date.</p>}
            </>
          ) : (
            <Notice tone="warning">{settings.message}</Notice>
          )}
        </div>
      </Card>
      {settings.ok && (
        <Card className="mb-4">
          <CardHeader title="Settlement mode" description="Direct: Razorpay settles to the HDFC bank and BAL pays each seller (payout Dr Seller Payable / Cr HDFC). Escrow: from the start date Razorpay's escrow pays the seller directly (payout Dr Seller Payable / Cr Razorpay Receivable) and only BAL's share reaches the bank. Payments before the start date keep their route; COD always stays outside the escrow. Refund Credits below the alert level show a warning on the Refund Credits Passbook." />
          <div className="space-y-4 px-4 pb-4">
            <DescriptionList
              items={[
                { label: "Mode", value: <Badge tone={settings.data.settlementMode === "escrow" ? "info" : "neutral"}>{settings.data.settlementMode === "escrow" ? "Escrow" : "Direct bank"}</Badge> },
                { label: "Escrow from", value: settings.data.escrowFrom ? formatDate(settings.data.escrowFrom) : "—" },
                { label: "Refund Credits alert below", value: `₹${Number(settings.data.refundCreditsMin ?? 0).toLocaleString("en-IN")}` },
              ]}
            />
            {superAdmin ? <SettlementModeForm mode={settings.data.settlementMode} escrowFrom={settings.data.escrowFrom} refundCreditsMin={settings.data.refundCreditsMin} refundCreditsOpening={settings.data.refundCreditsOpening} />
              : <p className="text-xs text-ink-muted">Only the Super Admin can change the settlement mode.</p>}
          </div>
        </Card>
      )}
      <Card className="mb-4">
        <CardHeader
          title="Automatic entries: orders, online payments and couriers"
          description="From the books start date on: each delivered order line (Dr Order Collection Clearing; Cr Seller Payable, GST TCS, Service Revenue and GST on the service; RTO / cancelled lines reversed), and each Razorpay checkout payment (Dr Razorpay receivable, gateway fee and its GST; Cr Order Collection Clearing). The advance of a partial-payment order that goes fully RTO is moved to RTO Advance Retained. Each delivered line also books the COD the courier collected (Dr COD Receivable Shiprocket / Delhivery; Cr Order Collection Clearing) and its courier charge (Dr Shipping expense and input GST; Cr the courier wallet), and each RTO line its RTO freight. Runs every 30 minutes while on."
        />
        <div className="space-y-4 px-4 pb-4">
          {!rules.ok ? (
            <Notice tone="warning">{rules.message}</Notice>
          ) : (
            <>
              <DescriptionList
                items={[
                  { label: "Status", value: <Badge tone={rules.data.autoPostOrders ? "success" : "neutral"}>{rules.data.autoPostOrders ? "On" : "Off"}</Badge> },
                  { label: "Schedule", value: rules.data.orderDelivery?.schedule ?? "—" },
                  {
                    label: "Last run",
                    value: rules.data.orderDelivery?.running ? "Running now…" : rules.data.orderDelivery?.lastRun ? (
                      <span>
                        {formatDateTime(rules.data.orderDelivery.lastRun.finishedAt)}
                        <span className={cn("block text-xs", rules.data.orderDelivery.lastRun.ok ? "text-ink-muted" : "text-danger-ink")}>
                          {rules.data.orderDelivery.lastRun.ok ? rules.data.orderDelivery.lastRun.summary : rules.data.orderDelivery.lastRun.error}
                        </span>
                      </span>
                    ) : "Never",
                  },
                  { label: "Lines that could not post", value: String(rules.data.openExceptions ?? 0) },
                ]}
              />
              {superAdmin ? <AutoPostForm on={rules.data.autoPostOrders} /> : <p className="text-xs text-ink-muted">Only the Super Admin can turn this on or off.</p>}
            </>
          )}
        </div>
        {exceptions.ok && exceptions.data.length > 0 && (
          <BooksTable>
            <thead>
              <tr>
                <th className={th}>Order</th>
                <th className={th}>Payout line</th>
                <th className={th}>Problem</th>
                <th className={th}>Last tried</th>
                <th className={th}>Tries</th>
              </tr>
            </thead>
            <tbody>
              {exceptions.data.map((x) => (
                <tr key={x.id}>
                  <td className={cn(td, "text-xs")}>{x.details?.orderId ?? "—"}<span className="block text-ink-muted">{x.details?.vendorId ?? ""}</span></td>
                  <td className={cn(td, "text-xs")}>{x.sourceRef}</td>
                  <td className={cn(td, "text-xs")}><Badge tone="warning">{x.code}</Badge><span className="mt-1 block text-ink-soft">{x.message}</span></td>
                  <td className={cn(td, "whitespace-nowrap text-xs")}>{formatDateTime(x.lastSeen)}</td>
                  <td className={cn(td, "text-xs")}>{x.seenCount}</td>
                </tr>
              ))}
            </tbody>
          </BooksTable>
        )}
      </Card>
      {superAdmin && (
        <Card>
          <CardHeader title="Audit log" description="Append-only: who did what, when, from where, and why." />
          {!audit?.ok ? (
            <div className="p-4"><Notice tone="warning">{audit?.message}</Notice></div>
          ) : audit.data.length === 0 ? (
            <EmptyState title="No changes yet" />
          ) : (
            <>
              <BooksTable>
                <thead>
                  <tr>
                    <th className={th}>When</th>
                    <th className={th}>Who</th>
                    <th className={th}>Action</th>
                    <th className={th}>Item</th>
                    <th className={th}>Detail</th>
                    <th className={th}>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {audit.data.map((a) => (
                    <tr key={a.id}>
                      <td className={cn(td, "whitespace-nowrap text-xs")}>{formatDateTime(a.at)}</td>
                      <td className={cn(td, "text-xs")}>{a.admin?.name || "System"}<span className="block text-ink-muted">{a.ip}</span></td>
                      <td className={td}><Badge tone={ACTION_TONE[a.action] ?? "neutral"}>{a.action}</Badge></td>
                      <td className={cn(td, "text-xs")}>{a.entity === "journal" ? <a className="text-[#408dfb] hover:underline" href={`${BOOKS}/journals/${a.entityId}`}>Entry #{a.entityId}</a> : `${a.entity} ${a.entityId}`}</td>
                      <td className={cn(td, "text-xs text-ink-soft")}>{summary(a)}</td>
                      <td className={cn(td, "text-xs text-ink-soft")}>{a.reason ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </BooksTable>
              <div className="flex justify-end gap-2 px-4 py-3">
                {page > 1 && <ButtonLink size="xs" href={`${BOOKS}/settings?page=${page - 1}`}>Newer</ButtonLink>}
                {audit.data.length === 50 && <ButtonLink size="xs" href={`${BOOKS}/settings?page=${page + 1}`}>Older</ButtonLink>}
              </div>
            </>
          )}
        </Card>
      )}
    </>
  );
}
