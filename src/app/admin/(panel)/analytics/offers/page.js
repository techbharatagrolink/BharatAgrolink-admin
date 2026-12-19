import Link from "next/link";
import { ArrowRight, BadgePercent, CheckCircle2, Clock, Gift, IndianRupee, Route, Search, ShoppingBag, TimerOff, UserRound, X } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { formatDateTime, formatINR, formatNumber, formatPercent } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AnalyticsLoadState, Tip, analyticsPage } from "@/components/admin/analytics/analytics-parts";
import { Insight, KpiTiles } from "@/components/admin/analytics/kpi-tiles";
import { cn } from "@/lib/utils";

import { ResetFiltersOnReload } from "@/components/data-table/reset-on-reload";
import { FilterForm } from "@/components/data-table/filter-form";
import { SmartSearchField } from "@/components/ui/smart-search-field";
export const metadata = { title: "Welcome Offer" };

const STATUSES = [
  { value: "used", label: "Used on an order", tone: "success" },
  { value: "active", label: "Not used yet", tone: "warning" },
  { value: "expired", label: "Expired unused", tone: "neutral" },
];
const STATUS = Object.fromEntries(STATUSES.map((s) => [s.value, s]));

const STEPS = { shown: "Saw the offer", login: "Started login" };

const href = ({ status, q, page, step } = {}) => {
  const p = new URLSearchParams();
  if (step) p.set("step", step);
  if (status) p.set("status", status);
  if (q) p.set("q", q);
  if (page && page > 1) p.set("page", String(page));
  return `/admin/analytics/offers${p.size ? `?${p}` : ""}`;
};

/** Welcome Offer: Meta ad visitors' ₹50 sign-up coupon (WELCOME50): who got it and who ordered with it. */
export default async function AnalyticsOffersPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const page = await analyticsPage({ screen: "offers", title: "Welcome Offer", description: "Meta ad visitors' sign-up coupon: who got it, and who ordered with it.", searchParams: sp, range: false });
  if (page.denied) return page.denied;

  const step = STEPS[sp.step] ? sp.step : undefined;
  const status = !step && STATUS[sp.status] ? sp.status : undefined;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const pageNo = Math.max(1, Number(sp.page) || 1);
  const result = await loadAnalytics(page.user, "offers", { status, step, q: q || undefined, page: pageNo > 1 ? pageNo : undefined });
  const visitors = step && Array.isArray(result.data?.visitors) ? result.data.visitors : null;
  const blocked = AnalyticsLoadState({ result, what: "the welcome offer" });
  if (blocked)
    return (
      <>
        {page.header(null)}
        {blocked}
      </>
    );

  const d = result.data;
  const s = d.summary;
  const o = d.offer;
  const from = d.total ? (d.page - 1) * d.pageSize + 1 : 0;
  const to = Math.min(d.total, d.page * d.pageSize);
  const steps = [
    // Each step opens its list below: visitors (with their name once they log in) or coupon customers.
    { label: "Saw the offer", value: s.shown, hint: "Visitors", href: `${href({ step: "shown" })}#customers`, title: "See the visitors who saw the offer" },
    { label: "Started login", value: s.loginStarted, hint: "Visitors", href: `${href({ step: "login" })}#customers`, title: "See the visitors who started login" },
    { label: "Got the coupon", value: s.granted, hint: "New customers", href: `${href()}#customers`, title: "See every customer who got the coupon" },
    { label: "Ordered with it", value: s.used, hint: "Orders", href: `${href({ status: "used" })}#customers`, title: "See the customers who ordered with the coupon" },
  ];

  return (
    <>
      {page.header(null)}
      <p className="mb-3 text-xs text-ink-muted">
        <b className="text-ink">{o.code}</b>: ₹{formatNumber(o.amount)} off the first order above ₹{formatNumber(o.minOrder)}, for new customers from a Meta ad, valid {o.days} days from sign-up, once.
      </p>

      <KpiTiles
        cols={5}
        items={[
          { label: "Coupons Given", value: formatNumber(s.granted), icon: Gift, tone: "brand", hint: "New sign-ups from Meta ads", href: `${href()}#customers` },
          { label: "Used on an Order", value: formatNumber(s.used), icon: CheckCircle2, tone: "success", hint: `${formatPercent(s.usedRatePct)} of coupons given`, href: `${href({ status: "used" })}#customers` },
          { label: "Not Used Yet", value: formatNumber(s.active), icon: Clock, tone: "warning", hint: "Still valid: send a reminder", href: `${href({ status: "active" })}#customers` },
          { label: "Expired Unused", value: formatNumber(s.expired), icon: TimerOff, tone: "neutral", hint: `After ${o.days} days`, href: `${href({ status: "expired" })}#customers` },
          { label: "Sales with Coupon", value: formatINR(s.orderValue), icon: IndianRupee, tone: "info", hint: `Discount given ${formatINR(s.discount)}`, href: `${href({ status: "used" })}#customers` },
        ]}
      />

      {/* From the offer to the order, step by step. */}
      <Card className="mt-4">
        <CardHeader title="From Meta ad to order" description="Popup shown → login started → coupon given (new customers) → order placed with the coupon." />
        <ol className="grid grid-cols-2 gap-2 px-4 pb-4 sm:grid-cols-4 sm:gap-3">
          {steps.map((st, i) => {
            const prev = i ? steps[i - 1].value : null;
            const pct = prev ? Math.round((st.value / prev) * 1000) / 10 : null;
            return (
              <li key={st.label} className="relative">
                <Link
                  href={st.href}
                  title={st.title}
                  className="block h-full rounded-lg border border-line bg-surface-muted/40 p-3 transition hover:-translate-y-0.5 hover:border-brand-600 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40"
                >
                <p className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                  <span className="flex size-5 items-center justify-center rounded-full bg-brand-600 text-micro font-bold text-white">{i + 1}</span>
                  {st.label}
                </p>
                <p className="mt-1 text-xl font-bold text-ink tabular">{formatNumber(st.value)}</p>
                <p className="text-micro text-ink-muted">
                  {st.hint}
                  {pct != null && <> · {formatPercent(pct)} of previous</>}
                </p>
                </Link>
                {i < steps.length - 1 && <ArrowRight className="absolute top-1/2 -right-2.5 hidden size-4 -translate-y-1/2 text-ink-muted sm:block" aria-hidden />}
              </li>
            );
          })}
        </ol>
        {s.existingCustomers > 0 && (
          <p className="border-t border-line px-4 py-2 text-xs text-ink-muted">
            {formatNumber(s.existingCustomers)} existing customers also logged in from the offer (they get no coupon and are not told about it).
          </p>
        )}
      </Card>

      {s.active > 0 && (
        <div className="mt-3">
          <Insight icon={BadgePercent} tone="warning" title={`${formatNumber(s.active)} customers have not used their ₹${formatNumber(o.amount)} coupon yet`}>
            Send a WhatsApp reminder before it expires. <Link href={href({ status: "active" })} className="font-medium text-brand-700 hover:underline">See the list →</Link>
          </Insight>
        </div>
      )}

      <Card className="mt-4 scroll-mt-4" id="customers">
        <FilterForm method="get" action="/admin/analytics/offers" className="ba-btn-row flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <ResetFiltersOnReload keys={["q", "status", "step", "page"]} />
          {status && <input type="hidden" name="status" value={status} />}
          {step && <input type="hidden" name="step" value={step} />}
          <label className="flex min-w-56 flex-1 flex-col gap-1 text-xs font-medium text-ink-soft">
            Search customer
            <span className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
              <SmartSearchField name="q" maxLength={80} defaultValue={q} placeholder="Name, mobile number or order ID" className="h-9 w-full rounded-md border border-line-strong bg-surface pr-3 pl-8 text-sm text-ink outline-none focus:border-brand-600" />
            </span>
          </label>
          <Button type="submit" size="md" variant="primary">
            Search
          </Button>
          <div className="ba-row-full flex flex-wrap gap-1.5" role="group" aria-label="Coupon status">
            {Object.entries(STEPS).map(([value, label]) => (
              <ButtonLink key={value} href={href({ step: value, q })} size="md" variant={step === value ? "primary" : "outline"} aria-pressed={step === value}>
                {label}
              </ButtonLink>
            ))}
            <ButtonLink href={href({ q })} size="md" variant={!status && !step ? "primary" : "outline"} aria-pressed={!status && !step}>
              All coupons
            </ButtonLink>
            {STATUSES.map((st) => (
              <ButtonLink key={st.value} href={href({ status: st.value, q })} size="md" variant={status === st.value ? "primary" : "outline"} aria-pressed={status === st.value}>
                {st.label}
              </ButtonLink>
            ))}
          </div>
        </FilterForm>

        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2 text-xs">
          <span className="text-ink-muted">
            {d.total ? (
              <>
                <b className="text-ink tabular">
                  {formatNumber(from)}–{formatNumber(to)}
                </b>{" "}
                of <b className="text-ink tabular">{formatNumber(d.total)}</b> {step ? `visitors who ${STEPS[step].toLowerCase()}` : "customers"} · newest first
              </>
            ) : (
              step ? "No visitors" : "No customers"
            )}
          </span>
          {(status || q || step) && (
            <Link href={href()} className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 font-medium text-ink-soft hover:text-ink">
              Clear filters <X className="size-3" aria-hidden />
            </Link>
          )}
        </div>

        {visitors ? (
          <MiniTable
            selectable
            remember={false}
            columnsButton
            columns={[
              {
                key: "name",
                label: "Customer",
                render: (r) =>
                  r.customerId ? (
                    <Link href={`/admin/analytics/predictions/customer/${encodeURIComponent(r.customerId)}`} className="font-medium text-brand-700 hover:underline" title="Open the customer's AI profile">
                      {r.name || r.customerId}
                    </Link>
                  ) : (
                    <span className="text-ink-muted" title="Has not logged in, so the name is not known">Visitor (not logged in)</span>
                  ),
                exportValue: (r) => r.name || "",
              },
              { key: "mobile", label: "Mobile", render: (r) => (r.mobile ? <span className="tabular">{r.mobile}</span> : "—"), exportValue: (r) => r.mobile || "" },
              {
                key: "result",
                label: "Result",
                render: (r) =>
                  r.coupon ? <Badge tone="success">Got the coupon</Badge> : r.existingCustomer ? <Badge tone="neutral">Existing customer</Badge> : r.customerId ? <Badge tone="info">Logged in</Badge> : <Badge tone="warning">Did not log in</Badge>,
                exportValue: (r) => (r.coupon ? "Got the coupon" : r.existingCustomer ? "Existing customer" : r.customerId ? "Logged in" : "Did not log in"),
              },
              { key: "lastAt", label: "Last Seen", render: (r) => formatDateTime(r.lastAt), exportValue: (r) => r.lastAt },
              { key: "firstAt", label: "First Seen", render: (r) => formatDateTime(r.firstAt), exportValue: (r) => r.firstAt },
              { key: "campaign", label: "Ad Campaign", render: (r) => r.campaign || "—", exportValue: (r) => r.campaign || "" },
              { key: "device", label: "Device", render: (r) => r.device || "—", exportValue: (r) => r.device || "" },
              { key: "city", label: "City", render: (r) => r.city || "—", exportValue: (r) => r.city || "" },
              {
                key: "actions",
                label: "Actions",
                export: false,
                render: (r) => (
                  <span className="flex flex-wrap items-center gap-1.5">
                    <ButtonLink href={`/admin/analytics/visitors/${encodeURIComponent(r.customerId || r.visitorId)}`} variant="outline" size="xs" title="See this visitor's visits and actions">
                      <Route className="size-3.5" aria-hidden />
                      Journey
                    </ButtonLink>
                    {r.appUserId && (
                      <ButtonLink href={`/admin/customers/${r.appUserId}`} variant="ghost" size="xs" title="Open customer details">
                        <UserRound className="size-3.5" aria-hidden />
                        Details
                      </ButtonLink>
                    )}
                  </span>
                ),
              },
            ]}
            rows={visitors.map((r) => ({ id: r.visitorId, ...r }))}
            empty={q ? "No visitors match this search." : "No visitors yet."}
            exportName={page.exportable ? `welcome-offer-${step}` : undefined}
          />
        ) : (
        <MiniTable
          selectable
          remember={false}
          columnsButton
          columns={[
            {
              key: "name",
              label: "Customer",
              render: (r) => (
                <Link href={`/admin/analytics/predictions/customer/${encodeURIComponent(r.customerId)}`} className="font-medium text-brand-700 hover:underline" title="Open the customer's AI profile">
                  {r.name || r.customerId}
                </Link>
              ),
              exportValue: (r) => r.name || "",
            },
            { key: "mobile", label: "Mobile", render: (r) => (r.mobile ? <span className="tabular">{r.mobile}</span> : "—"), exportValue: (r) => r.mobile || "" },
            {
              key: "status",
              label: "Coupon Status",
              render: (r) => <Badge tone={STATUS[r.status]?.tone ?? "neutral"}>{STATUS[r.status]?.label ?? r.status}</Badge>,
              exportValue: (r) => STATUS[r.status]?.label ?? r.status,
            },
            {
              key: "order",
              label: "Order with Coupon",
              render: (r) =>
                r.order ? (
                  <Link href={`/admin/orders/${encodeURIComponent(r.order.orderId)}`} className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">
                    <ShoppingBag className="size-3.5" aria-hidden />
                    {r.order.orderId}
                  </Link>
                ) : (
                  "—"
                ),
              exportValue: (r) => r.order?.orderId ?? "",
            },
            { key: "orderTotal", label: "Order Value", render: (r) => (r.order ? formatINR(r.order.total) : "—"), exportValue: (r) => r.order?.total ?? "" },
            { key: "discount", label: "Discount", render: (r) => (r.order ? formatINR(r.order.discount) : "—"), exportValue: (r) => r.order?.discount ?? "" },
            { key: "orderStatus", label: "Order Status", render: (r) => r.order?.status || "—", exportValue: (r) => r.order?.status ?? "" },
            { key: "usedAt", label: "Ordered On", render: (r) => (r.order?.placedAt ? formatDateTime(r.order.placedAt) : "—"), exportValue: (r) => r.order?.placedAt ?? "" },
            { key: "grantedAt", label: "Coupon Given", render: (r) => formatDateTime(r.grantedAt), exportValue: (r) => r.grantedAt },
            {
              key: "expiresAt",
              label: "Valid Till",
              render: (r) => <span className={cn(r.status === "expired" && "text-ink-muted line-through")}>{formatDateTime(r.expiresAt)}</span>,
              exportValue: (r) => r.expiresAt,
            },
            {
              key: "actions",
              label: "Actions",
              export: false,
              render: (r) => (
                <span className="flex flex-wrap items-center gap-1.5">
                  <ButtonLink href={`/admin/analytics/visitors/${encodeURIComponent(r.customerId)}`} variant="outline" size="xs" title="See this customer's visits, actions and orders">
                    <Route className="size-3.5" aria-hidden />
                    Journey
                  </ButtonLink>
                  {r.appUserId && (
                    <ButtonLink href={`/admin/customers/${r.appUserId}`} variant="ghost" size="xs" title="Open customer details">
                      <UserRound className="size-3.5" aria-hidden />
                      Details
                    </ButtonLink>
                  )}
                </span>
              ),
            },
          ]}
          rows={d.rows.map((r) => ({ id: r.customerId, ...r }))}
          empty={status || q ? "No customers match these filters." : "No coupons given yet. They appear when a new customer signs up from a Meta ad."}
          exportName={page.exportable ? `welcome-offer${status ? `-${status}` : ""}` : undefined}
        />
        )}

        {d.total > d.pageSize && (
          <div className="flex items-center justify-end gap-2 border-t border-line px-4 py-2">
            <ButtonLink href={href({ status, step, q, page: d.page - 1 })} size="sm" variant="outline" aria-disabled={d.page <= 1} className={cn(d.page <= 1 && "pointer-events-none opacity-50")}>
              Previous
            </ButtonLink>
            <ButtonLink href={href({ status, step, q, page: d.page + 1 })} size="sm" variant="outline" aria-disabled={to >= d.total} className={cn(to >= d.total && "pointer-events-none opacity-50")}>
              Next
            </ButtonLink>
          </div>
        )}
        <Tip>“Used on an order” means an order was placed with {o.code}. Click the order ID to open it, or Journey to see what the customer did on the website.</Tip>
      </Card>
    </>
  );
}
