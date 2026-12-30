import Link from "next/link";
import { Route, Search } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { formatDateTime, formatNumber } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AnalyticsLoadState, DEVICE_LABELS, LocationCell, PLATFORM_OPTIONS, RangeNote, Tip, analyticsPage, TrafficSource, locationText, originLabel, platformParam, rangeParams } from "@/components/admin/analytics/analytics-parts";

import { ResetFiltersOnReload } from "@/components/data-table/reset-on-reload";
import { FilterForm } from "@/components/data-table/filter-form";
import { SmartSearchField } from "@/components/ui/smart-search-field";
export const metadata = { title: "Visitor Journey" };

const TYPES = [
  { value: "all", label: "All Visitors" },
  { value: "customers", label: "Logged-in Customers" },
  { value: "anonymous", label: "Anonymous Visitors" },
];
/** Customer types (same rules as the AI profile): orders placed minus cancelled; Loyal = 5+ orders or Champions / Loyal segment. */
const CUSTOMER_TYPES = ["guest", "registered", "first_time", "repeat", "loyal"];
const TYPE_TONE = { guest: "neutral", registered: "info", first_time: "info", repeat: "brand", loyal: "success" };
const TYPE_RULE = {
  guest: "Never logged in, no orders",
  registered: "Logged in or signed up, no order yet",
  first_time: "Exactly 1 order (not cancelled)",
  repeat: "2 or more orders",
  loyal: "5+ orders, or ordering often and recently (Champions / Loyal)",
};

const journeyHref = (id) => `/admin/analytics/visitors/${encodeURIComponent(id)}`;

/** Visitor Journey: every visitor of the period; open one to see their complete journey. */
export default async function VisitorJourneyListPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const page = await analyticsPage({ screen: "visitors", title: "Visitor Journey", description: "Every visitor in the selected period. Open a visitor to see each visit and every action they took, in order.", searchParams: sp });
  if (page.denied) return page.denied;

  const type = TYPES.some((t) => t.value === sp.type) ? sp.type : "all";
  const platform = platformParam(sp) ?? "all";
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const ctype = CUSTOMER_TYPES.includes(sp.ctype) ? sp.ctype : "";
  const rto = sp.rto === "1";
  const pageNo = Math.max(1, Number(sp.page) || 1);
  const result = await loadAnalytics(page.user, "visitors", { ...rangeParams(sp), platform: platform === "all" ? undefined : platform, q: q || undefined, type, ctype: ctype || undefined, rto: rto ? "1" : undefined, page: pageNo });
  const blocked = AnalyticsLoadState({ result, what: "visitors" });
  if (blocked)
    return (
      <>
        {page.header(null)}
        {blocked}
      </>
    );

  const { range, total, visitors, pageSize, customerTypes, rtoFlagged } = result.data;
  const typeCounts = customerTypes ?? [];
  const allCount = typeCounts.reduce((sum, t) => sum + t.visitors, 0);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const link = (changes) => {
    const params = new URLSearchParams({ from: range.from, to: range.to, type, ...(platform !== "all" ? { platform } : {}), ...(q ? { q } : {}), ...(ctype ? { ctype } : {}), ...(rto ? { rto: "1" } : {}), ...changes });
    for (const [k, v] of [...params]) if (!v || (k === "type" && v === "all") || (k === "platform" && v === "all") || (k === "page" && v === "1")) params.delete(k);
    return `/admin/analytics/visitors?${params}`;
  };

  return (
    <>
      {page.header(range)}
      <RangeNote range={{ ...range, comparison: null }} />

      <div className="mb-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Platform">
        <span className="mr-1 text-xs font-medium text-ink-soft">Platform:</span>
        {PLATFORM_OPTIONS.map((opt) => (
          <ButtonLink
            key={opt.value}
            href={link({ platform: opt.value, page: "1" })}
            size="xs"
            variant={platform === opt.value ? "primary" : "outline"}
            aria-pressed={platform === opt.value}
          >
            {opt.value === "android" ? "App Visitor Journey (Android)" : opt.label}
          </ButtonLink>
        ))}
      </div>

      <Card>
        <FilterForm method="get" action="/admin/analytics/visitors" className="ba-btn-row flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
          <ResetFiltersOnReload keys={["platform", "ctype", "q", "rto", "type", "page"]} />
          <input type="hidden" name="from" value={range.from} />
          <input type="hidden" name="to" value={range.to} />
          {platform !== "all" && <input type="hidden" name="platform" value={platform} />}
          {type !== "all" && <input type="hidden" name="type" value={type} />}
          {ctype && <input type="hidden" name="ctype" value={ctype} />}
          {rto && <input type="hidden" name="rto" value="1" />}
          <label className="flex min-w-64 flex-1 flex-col gap-1 text-xs font-medium text-ink-soft">
            Search visitor
            <SmartSearchField
              name="q" maxLength={80}
              defaultValue={q}
              placeholder="Customer name, mobile number, customer ID or visitor ID"
              className="h-9 rounded-md border border-line-strong bg-surface px-3 text-sm text-ink outline-none focus:border-brand-600"
            />
          </label>
          <Button type="submit" size="md" variant="primary">
            <Search className="size-4" aria-hidden />
            Search
          </Button>
          {q && (
            <ButtonLink href={link({ q: "" })} size="md" variant="ghost">
              Clear
            </ButtonLink>
          )}
        </FilterForm>
        {/* Customer type: the counts are for the period and search, before this filter. */}
        <div className="ba-btn-row flex flex-wrap items-center gap-1 border-b border-line px-4 py-2" role="group" aria-label="Customer type">
          <span className="ba-row-full mr-1 text-xs font-medium text-ink-soft">Customer type</span>
          <ButtonLink href={link({ ctype: "", type: "all", page: "1" })} size="xs" variant={!ctype && type === "all" ? "primary" : "outline"} aria-pressed={!ctype && type === "all"}>
            All{customerTypes ? ` (${formatNumber(allCount)})` : ""}
          </ButtonLink>
          {typeCounts.map((t) => (
            <ButtonLink key={t.key} href={link({ ctype: ctype === t.key ? "" : t.key, type: "all", page: "1" })} size="xs" variant={ctype === t.key ? "primary" : "outline"} aria-pressed={ctype === t.key} title={TYPE_RULE[t.key]}>
              {t.label} ({formatNumber(t.visitors)})
            </ButtonLink>
          ))}
          {customerTypes && (
            <ButtonLink href={link({ rto: rto ? "" : "1", page: "1" })} size="xs" variant={rto ? "danger" : "outline"} aria-pressed={rto} title="Customers with 2 or more RTO orders">
              2+ RTO orders ({formatNumber(rtoFlagged ?? 0)})
            </ButtonLink>
          )}
        </div>
        <div className="ba-btn-row flex flex-wrap items-center gap-1 px-4 py-2" role="group" aria-label="Visitor type">
          {!customerTypes &&
            TYPES.map((t) => (
              <ButtonLink key={t.value} href={link({ type: t.value, page: "1" })} size="xs" variant={type === t.value ? "primary" : "outline"} aria-pressed={type === t.value}>
                {t.label}
              </ButtonLink>
            ))}
          <span className="ba-row-full ml-auto text-xs text-ink-muted">
            {formatNumber(total)} visitor{total === 1 ? "" : "s"} · most recent first
          </span>
        </div>
        <MiniTable selectable remember={false} columnsButton
          columns={[
            {
              key: "visitor",
              label: "Visitor",
              render: (r) => (
                <Link href={journeyHref(r.visitorId)} className="font-medium text-brand-700 hover:underline">
                  {r.name || (r.customerId ? "Customer (name not set)" : "Anonymous Visitor")}
                </Link>
              ),
              exportValue: (r) => r.name || (r.customerId ? "Customer" : "Anonymous"),
            },
            {
              key: "type",
              label: "Customer Type",
              render: (r) =>
                r.customerType ? (
                  <span className="inline-flex flex-wrap items-center gap-1">
                    <Badge tone={TYPE_TONE[r.customerType.key] ?? "neutral"}>{r.customerType.label}</Badge>
                    {r.rtoFlag && <Badge tone="danger">RTO risk</Badge>}
                  </span>
                ) : (
                  <Badge tone={r.customerId ? "success" : "neutral"}>{r.customerId ? "Customer" : "Anonymous"}</Badge>
                ),
              exportValue: (r) => (r.customerType ? `${r.customerType.label}${r.rtoFlag ? " (RTO risk)" : ""}` : r.customerId ? "Customer" : "Anonymous"),
            },
            { key: "mobile", label: "Mobile", render: (r) => (r.mobile ? <span className="tabular">{r.mobile}</span> : <span className="text-ink-muted">{r.customerId ? "—" : "Not logged in"}</span>), exportValue: (r) => r.mobile ?? "" },
            { key: "location", label: "Location", wrap: true, render: (r) => <LocationCell location={r.location} />, exportValue: (r) => (r.location ? `${locationText(r.location)} (${r.location.source})` : "") },
            { key: "sessions", label: "Visits", render: (r) => formatNumber(r.sessions) },
            { key: "pageViews", label: "Pages Viewed", render: (r) => formatNumber(r.pageViews) },
            { key: "productViews", label: "Products Viewed", render: (r) => formatNumber(r.productViews) },
            { key: "searches", label: "Searches", render: (r) => formatNumber(r.searches) },
            { key: "cartAdds", label: "Cart Adds", render: (r) => formatNumber(r.cartAdds) },
            { key: "orders", label: "Orders", render: (r) => (r.orders ? <span className="font-medium text-success-ink">{formatNumber(r.orders)}</span> : "0"), exportValue: (r) => r.orders },
            {
              key: "platform",
              label: "Platform",
              render: (r) => {
                const plats = r.platforms?.length ? r.platforms : [];
                if (!plats.length) return <span className="text-ink-muted">—</span>;
                return (
                  <span className="inline-flex flex-wrap items-center gap-1">
                    {plats.includes("android") && <Badge tone="brand">Android App{r.appVersion ? ` v${r.appVersion}` : ""}</Badge>}
                    {plats.includes("web") && <Badge tone="info">Website</Badge>}
                  </span>
                );
              },
              exportValue: (r) => (r.platforms ?? []).join(", "),
            },
            { key: "device", label: "Device", render: (r) => DEVICE_LABELS[r.device] ?? r.device ?? "—", exportValue: (r) => DEVICE_LABELS[r.device] ?? r.device ?? "" },
            { key: "source", label: "Traffic Source", render: (r) => <TrafficSource row={r} />, exportValue: (r) => originLabel(r) },
            { key: "firstSeen", label: "First Visit", render: (r) => formatDateTime(r.firstSeen), exportValue: (r) => r.firstSeen },
            { key: "lastSeen", label: "Last Activity", render: (r) => formatDateTime(r.lastSeen), exportValue: (r) => r.lastSeen },
            { key: "customerId", label: "Customer ID", render: (r) => r.customerId ?? "—" },
            { key: "visitorId", label: "Visitor ID", render: (r) => <span className="font-mono text-xs">{r.visitorId}</span>, exportValue: (r) => r.visitorId },
            {
              key: "open",
              label: "Actions",
              export: false,
              render: (r) => (
                <ButtonLink href={journeyHref(r.visitorId)} variant="outline" size="xs" title="See this visitor's journey">
                  <Route className="size-3.5" aria-hidden />
                  View Journey
                </ButtonLink>
              ),
            },
          ]}
          rows={visitors.map((v) => ({ id: v.visitorId, ...v }))}
          empty={q ? "No visitor matches this search in the selected period." : "No visitors in the selected period."}
          exportName={page.exportable ? "visitors" : undefined}
        />
        {pages > 1 && (
          <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2 text-sm">
            <span className="text-ink-muted">
              Page {pageNo} of {pages}
            </span>
            <span className="flex gap-1">
              <ButtonLink href={link({ page: String(pageNo - 1) })} size="xs" variant="outline" aria-disabled={pageNo <= 1} className={pageNo <= 1 ? "pointer-events-none opacity-50" : ""}>
                Previous
              </ButtonLink>
              <ButtonLink href={link({ page: String(pageNo + 1) })} size="xs" variant="outline" aria-disabled={pageNo >= pages} className={pageNo >= pages ? "pointer-events-none opacity-50" : ""}>
                Next
              </ButtonLink>
            </span>
          </div>
        )}
        <Tip>
          Click a visitor or View Journey to see each visit and every action in order. Mobile and delivery location are shown for logged-in customers;
          for anonymous visitors the location comes from a pincode they checked or, approximately, their internet connection.
        </Tip>
      </Card>
    </>
  );
}
