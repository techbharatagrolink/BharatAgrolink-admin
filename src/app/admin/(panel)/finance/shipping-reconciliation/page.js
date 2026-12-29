import Link from "next/link";
import { Card } from "@/components/ui/card";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { LinkTabs, StatCard, StatGrid } from "@/components/ui/page";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { CaseDetail } from "@/components/admin/dispatch/case-detail";
import { QueryDrawer } from "@/components/admin/dispatch/query-drawer";
import { blank, day, dispatchPage, link, LoadError, money, one, Pager, pageNo, pick, recordId, SearchForm, Status } from "@/components/admin/dispatch/ui";
import { can, canExport } from "@/lib/auth/permissions";
import { loadDispatch } from "@/lib/services/admin/dispatch";

export const metadata = { title: "Shipping Reconciliation" };

const PATH = "/admin/finance/shipping-reconciliation";
const VIEWS = { all: "All cases", refund_open: "Refund pending", to_verify: "To verify", to_approve: "To approve", to_pay: "To pay", to_close: "Ready to close" };

export default async function ShippingReconciliationPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const view = pick(Object.keys(VIEWS), sp.view, "all");
  const f = { q: one(sp.q).slice(0, 80), from: day(sp.from), to: day(sp.to) };
  const page = pageNo(sp.page);
  const caseId = recordId(sp.case);
  const { user, denied, header } = await dispatchPage({ permission: "dispatch.recon", title: "Shipping Reconciliation", description: "Self-shipped parcels: the courier refund and the payment to the seller. The seller is paid without waiting for the refund." });
  if (denied) return denied;
  const [list, detail] = await Promise.all([loadDispatch(user, "reconciliation", { view, ...f, page }), caseId ? loadDispatch(user, `self-shipping/${caseId}`) : null]);
  const t = list.data?.totals;
  return (
    <>
      {header(canExport(user) ? <a href={link("/admin/dispatch-control/export", { kind: "reconciliation", view, ...f })} className="inline-flex h-9 items-center rounded-md border border-line-strong bg-surface px-3.5 text-button font-medium text-ink hover:bg-surface-muted">Export</a> : null)}
      {t ? (
        <StatGrid className="mb-5">
          <StatCard label="Net shipping cost" value={money(t.netCost)} hint={`Charges ${money(t.debit)} + sellers ${money(t.alternate)} − refunds ${money(t.refunded)}`} />
          <StatCard label="Refund still expected" value={money(t.expectedRecovery)} hint="Not counted as received" tone="warning" />
          <StatCard label="Paid to sellers" value={money(t.paid)} hint={`of ${money(t.alternate)} payable`} tone="success" />
          <StatCard label="Late refunds" value={t.agingRefunds} hint="Older than the set limit" tone={t.agingRefunds ? "danger" : "neutral"} />
        </StatGrid>
      ) : null}
      <LinkTabs active={view} tabs={Object.entries(VIEWS).map(([value, label]) => ({ value, label, count: list.data?.counts?.[value], href: link(PATH, { view: value, ...f }) }))} />
      <SearchForm action={PATH} hidden={{ view }} q={f.q} placeholder="Order, AWB, settlement or seller" clearHref={link(PATH, { view })}>
        <div className="w-full sm:w-64"><DateRangePicker fromName="from" toName="to" defaultFrom={f.from} defaultTo={f.to} label="Case created" applyLabel="Done" /></div>
      </SearchForm>
      {list.error ? <LoadError error={list.error} what="the shipping reconciliation" /> : (
        <Card>
          <MiniTable empty={blank({ filtered: f.q || f.from || f.to, clearHref: link(PATH, { view }), title: view === "all" ? "No self-shipped parcels yet" : `Nothing under "${VIEWS[view]}"`, description: "Every self-shipping case appears here by itself, with the courier refund and the payment to the seller.", href: can(user, "dispatch.selfShip", "view") ? "/admin/self-shipping" : "", linkLabel: "Open Self-Shipping" })} columns={[
            { key: "order", label: "Order", render: (c) => <Link className="font-medium text-brand-700 hover:underline" scroll={false} href={link(PATH, { view, ...f, page: page > 1 ? page : "", case: c.id })}>{c.orderId}</Link> },
            { key: "seller", label: "Seller", render: (c) => c.sellerName },
            { key: "status", label: "Case", render: (c) => <Status value={c.status} /> },
            { key: "debit", label: "Courier charge", align: "right", render: (c) => money(c.refundExpected) },
            { key: "refund", label: "Refund", render: (c) => (c.refundExpected > 0 ? <Status value={c.refundStatus} /> : "—") },
            { key: "payable", label: "Seller payment", align: "right", render: (c) => money(c.payable) },
            { key: "pay", label: "Payment status", render: (c) => <Status value={c.reimbursementStatus} /> },
            { key: "utr", label: "Settlement", render: (c) => c.settlementId || "—" },
            { key: "net", label: "Net cost", align: "right", render: (c) => money(c.netCost) },
          ]} rows={list.data.rows} />
          <Pager data={list.data} href={(p) => link(PATH, { view, ...f, page: p })} />
        </Card>
      )}
      {detail ? (
        <QueryDrawer params={["case"]} title={detail.data?.orderId ?? "Case"} description={detail.data ? `${detail.data.sellerName} · case #${caseId}` : undefined} width="max-w-3xl">
          {detail.error ? <LoadError error={detail.error} what="this case" /> : <CaseDetail c={detail.data} canFinance={can(user, "dispatch.recon", "edit")} />}
        </QueryDrawer>
      ) : null}
    </>
  );
}
