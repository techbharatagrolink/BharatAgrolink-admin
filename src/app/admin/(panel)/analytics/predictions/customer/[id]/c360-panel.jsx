import Link from "next/link";
import { AlertTriangle, CalendarClock, Info, Lightbulb, Phone, ShoppingCart, Sparkles } from "lucide-react";
import { BarChart, HBarList } from "@/components/charts/charts";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { ProgressBar, Timeline } from "@/components/ui/page";
import { formatDate, formatDateTime, formatINR, formatNumber, formatPercent } from "@/lib/format";
import { storefrontUrl } from "@/lib/site";
import { cn } from "@/lib/utils";
import { ProfileTabs } from "./profile-ui";

/*
 * Customer 360 inside the Customer AI Profile: the same data as the CRM Customer 360 page (getCustomer360), laid
 * out as a short summary plus sections in tabs instead of one long page. The CRM page keeps its own layout.
 * `data.tier === "full"` shows money, returns, wallet, tickets and reviews, as on the CRM page.
 */

const storeUrl = (slug) => (slug ? `${storefrontUrl.replace(/\/$/, "")}/product/${slug}` : null);
const ago = (days) => (days == null ? "—" : days === 0 ? "today" : `${days} day${days === 1 ? "" : "s"} ago`);
const PAYMENT_LABELS = { cod: "COD", partial: "Partial", prepaid: "Prepaid", online: "Online", unknown: "Unknown" };
const SOURCE_LABELS = { google: "Google", facebook: "Meta", instagram: "Instagram", whatsapp: "WhatsApp", direct: "Direct", chatgpt: "ChatGPT", youtube: "YouTube" };
const INSIGHT_ICON = { danger: AlertTriangle, warning: CalendarClock, success: Sparkles, info: Lightbulb };
const INSIGHT_TONE = {
  danger: "border-danger-ink/20 bg-danger-bg text-danger-ink",
  warning: "border-warning-ink/20 bg-warning-bg text-warning-ink",
  success: "border-success-ink/20 bg-success-bg text-success-ink",
  info: "border-info-ink/20 bg-info-bg text-info-ink",
};
const RATING_TONE = { Excellent: "success", Good: "brand", Satisfactory: "warning", Poor: "danger" };
const barTone = (v) => (v == null ? "brand" : v <= 25 ? "danger" : v <= 50 ? "warning" : "brand");

function ProductName({ name, url, sub }) {
  const href = storeUrl(url);
  return (
    <span className="block max-w-72 min-w-0">
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="block truncate font-medium text-brand-700 hover:underline" title={name}>
          {name}
        </a>
      ) : (
        <span className="block truncate font-medium text-ink" title={name}>
          {name}
        </span>
      )}
      {sub && <span className="block truncate text-xs text-ink-muted">{sub}</span>}
    </span>
  );
}

/** A small number tile: label, value, one line of detail. */
function Tile({ label, value, hint, tone }) {
  return (
    <div className="min-w-0 rounded-xl border border-line bg-surface px-3 py-2.5">
      <p className="truncate text-xs text-ink-muted">{label}</p>
      <p className={cn("mt-0.5 text-lg font-semibold tabular", tone === "danger" ? "text-danger-ink" : tone === "warning" ? "text-warning-ink" : "text-ink")}>{value}</p>
      {hint && <p className="truncate text-[11px] text-ink-muted" title={typeof hint === "string" ? hint : undefined}>{hint}</p>}
    </div>
  );
}

function Section({ title, description, children, actions }) {
  return (
    <Card>
      <CardHeader title={title} description={description} actions={actions} />
      {children}
    </Card>
  );
}

function List({ items, empty, render }) {
  if (!items?.length) return <p className="text-sm text-ink-muted">{empty}</p>;
  return <ul className="divide-y divide-line text-sm">{items.map(render)}</ul>;
}

function Facts({ items }) {
  return (
    <dl className="grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2 xl:grid-cols-3">
      {items.filter(Boolean).map(({ label, value }) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-ink-muted">{label}</dt>
          <dd className="mt-0.5 break-words text-ink">{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Customer360Panel({ data }) {
  const { customer: c, summary: s, engagement: e, crm } = data;
  const full = data.tier === "full";
  const f = data.financials;
  const insights = data.insights ?? [];

  const tiles = [
    { label: "Orders", value: formatNumber(s.orders), hint: `${s.delivered} delivered · ${s.inProgress} in progress · ${s.cancelled} cancelled` },
    { label: "Lifetime value", value: formatINR(s.lifetimeValue), hint: `Avg order ${formatINR(s.avgOrderValue)}` },
    { label: "Last order", value: ago(s.daysSinceLastOrder), hint: s.avgDaysBetweenOrders ? `Every ~${s.avgDaysBetweenOrders} d · next ~${formatDate(s.nextOrderExpectedAt)}` : `First ${formatDate(s.firstOrderAt)}` },
    { label: "RTO rate", value: formatPercent(s.rtoRate), hint: `${s.rto} RTO · ${formatPercent(s.successRate)} delivered`, tone: s.rtoRate >= 30 ? "danger" : s.rtoRate > 0 ? "warning" : undefined },
    ...(full && f
      ? [
          { label: "Profit contributed", value: formatINR(f.profitContributed), hint: "Delivered lines only" },
          { label: "Discounts given", value: formatINR(f.discountsGiven), hint: f.couponsUsed?.length ? `Coupons: ${f.couponsUsed.join(", ")}` : "No coupon used" },
          { label: "RTO loss", value: formatINR(f.rtoLoss), hint: `Refunds ${formatINR(f.refunds)}`, tone: f.rtoLoss > 0 ? "danger" : undefined },
          { label: "Wallet balance", value: formatINR(f.walletBalance) },
        ]
      : []),
  ];

  const orders = (
    <Section title="Order history" description={`Latest ${data.orders.length} of ${s.orders} orders${s.salesAssisted ? ` · ${s.salesAssisted} placed by the sales team` : ""}`}>
      <MiniTable
        selectable
        remember={false}
        columnsButton
        columns={[
          { key: "orderId", label: "Order", render: (o) => <Link href={`/admin/orders/${encodeURIComponent(o.orderId)}`} className="font-mono text-xs text-brand-700 hover:underline">{o.orderId}</Link>, exportValue: (o) => o.orderId },
          { key: "createdAt", label: "Placed", render: (o) => formatDate(o.createdAt), exportValue: (o) => o.createdAt },
          { key: "items", label: "Products", wrap: true, render: (o) => <span className="block whitespace-normal text-xs text-ink-soft">{o.items.map((i) => `${i.name} ×${i.qty}`).join(", ")}</span>, exportValue: (o) => o.items.map((i) => `${i.name} x${i.qty}`).join("; ") },
          { key: "status", label: "Status", render: (o) => <StatusBadge status={o.status || o.bucket} /> },
          { key: "paymentMode", label: "Payment", render: (o) => PAYMENT_LABELS[String(o.paymentMode).toLowerCase()] ?? (o.paymentMode || "—") },
          { key: "value", label: "Value", render: (o) => formatINR(o.value), exportValue: (o) => o.value },
          ...(full
            ? [
                { key: "discount", label: "Discount", render: (o) => (o.discount ? `${formatINR(o.discount)}${o.coupon ? ` (${o.coupon})` : ""}` : "—"), exportValue: (o) => o.discount ?? 0 },
                { key: "profit", label: "Profit", render: (o) => formatINR(o.profit), exportValue: (o) => o.profit },
              ]
            : []),
          { key: "channel", label: "Placed via", render: (o) => [o.channel, o.salesman].filter(Boolean).join(" · ") || "—" },
        ]}
        rows={data.orders.map((o) => ({ ...o, id: o.orderId }))}
        empty="No orders."
        exportName={`customer-${c.id}-order-history`}
      />
    </Section>
  );

  const products = (
    <div className="space-y-4">
      {data.reorderDue?.length > 0 && (
        <Section title="Re-order due" description="Products bought more than once, by their usual gap.">
          <CardBody>
            <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {data.reorderDue.map((r) => (
                <li key={r.name} className="flex items-start justify-between gap-3 rounded-lg border border-line px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink" title={r.name}>
                      {r.name}
                    </span>
                    <span className="text-xs text-ink-muted">Every ~{r.avgGapDays} days · last {formatDate(r.lastBoughtAt)}</span>
                  </span>
                  <Badge tone={r.dueInDays < 0 ? "warning" : "info"}>{r.dueInDays < 0 ? `${-r.dueInDays}d overdue` : `in ${r.dueInDays}d`}</Badge>
                </li>
              ))}
            </ul>
          </CardBody>
        </Section>
      )}
      <Section title="Products bought" description={`${s.distinctProducts} products · ${formatNumber(s.itemsBought)} units in all`}>
        <MiniTable
          selectable
          remember={false}
          columnsButton
          columns={[
            { key: "name", label: "Product", render: (p) => <ProductName name={p.name} url={p.url} sub={p.sku} />, exportValue: (p) => p.name },
            { key: "category", label: "Category", render: (p) => p.category || "—" },
            { key: "orders", label: "Orders", render: (p) => formatNumber(p.orders), exportValue: (p) => p.orders },
            { key: "qty", label: "Units", render: (p) => `${formatNumber(p.qty)} (${p.delivered} delivered)`, exportValue: (p) => p.qty },
            { key: "lastBoughtAt", label: "Last bought", render: (p) => formatDate(p.lastBoughtAt), exportValue: (p) => p.lastBoughtAt },
            { key: "avgGapDays", label: "Buys every", render: (p) => (p.avgGapDays ? `~${p.avgGapDays} days` : "—") },
            ...(full ? [{ key: "spend", label: "Spend", render: (p) => formatINR(p.spend), exportValue: (p) => p.spend }] : []),
          ]}
          rows={data.products.map((p) => ({ ...p, id: p.productId || p.sku }))}
          empty="No products."
          exportName={`customer-${c.id}-products`}
        />
      </Section>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Interested but not bought" description="Opened on the website, never ordered: the best cross-sell list for the next call.">
          <CardBody>
            <List
              items={e.interestedNotBought}
              empty="Nothing: every product they opened was bought, or no opens are tracked."
              render={(v) => (
                <li key={v.productId} className="flex items-center justify-between gap-3 py-2">
                  <ProductName name={v.name} url={v.url} sub={`Last opened ${formatDateTime(v.lastAt)}`} />
                  <span className="shrink-0 text-xs text-ink-muted">{formatNumber(v.opens)}× opened</span>
                </li>
              )}
            />
          </CardBody>
        </Section>
        <Section title="Cart & wishlist" description="Waiting on the website right now.">
          <CardBody className="space-y-3">
            <div>
              <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-ink-muted uppercase">
                <ShoppingCart className="size-3.5" aria-hidden /> In cart ({data.cart?.length ?? 0})
              </p>
              <List
                items={data.cart}
                empty="Cart is empty."
                render={(it) => (
                  <li key={`${it.productId}-${it.sku}`} className="flex items-center justify-between gap-2 py-1.5">
                    <ProductName name={it.name} url={it.url} sub={it.sku} />
                    <span className="shrink-0 text-xs text-ink-muted">
                      ×{it.qty} · {ago(it.days)}
                    </span>
                  </li>
                )}
              />
            </div>
            <div>
              <p className="mb-1 text-xs font-semibold text-ink-muted uppercase">Wishlist ({data.wishlist?.length ?? 0})</p>
              <List items={data.wishlist} empty="Wishlist is empty." render={(it) => <li key={`${it.productId}-${it.sku}`} className="py-1.5"><ProductName name={it.name} url={it.url} /></li>} />
            </div>
          </CardBody>
        </Section>
      </div>
    </div>
  );

  const activity = (
    <div className="space-y-4">
      <Section title="Activity, last 12 months" description="Orders placed, product pages opened and searches, per month.">
        <CardBody>
          <BarChart
            data={data.trend}
            series={[
              { key: "orders", label: "Orders", color: "var(--chart-1)" },
              { key: "opens", label: "Product opens", color: "var(--chart-2)" },
              { key: "searches", label: "Searches", color: "var(--chart-3)" },
            ]}
            label="Customer activity by month"
            height={200}
          />
        </CardBody>
      </Section>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Website engagement" description={e.lastSeenAt ? `Last seen ${formatDateTime(e.lastSeenAt)}` : "Not seen on the website yet"}>
          <CardBody className="space-y-4">
            <Facts
              items={[
                { label: "Product opens", value: formatNumber(e.productOpens) },
                { label: "Products viewed", value: formatNumber(e.productsViewed) },
                { label: "Searches", value: formatNumber(e.searches) },
                { label: "Viewed → bought", value: formatPercent(e.viewToBuyRate) },
                { label: "First seen", value: formatDate(e.firstSeenAt) },
                { label: "Payment split", value: s.paymentModes?.map((p) => `${PAYMENT_LABELS[p.mode] ?? p.mode} ${p.orders}`).join(" · ") || "—" },
              ]}
            />
            {e.sources?.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-semibold text-ink-muted uppercase">Comes from</p>
                <HBarList data={e.sources.map((x) => ({ label: SOURCE_LABELS[x.source] ?? x.source, value: x.opens }))} format={(v) => `${formatNumber(v)} opens`} />
              </div>
            )}
          </CardBody>
        </Section>
        <Section title="Buys from categories">
          <CardBody>{data.categories?.length ? <HBarList data={data.categories.map((x) => ({ label: x.name, value: x.qty }))} format={(v) => `${formatNumber(v)} units`} /> : <p className="text-sm text-ink-muted">No category data.</p>}</CardBody>
        </Section>
      </div>
      <Section title="Search terms" description={`${formatNumber(e.searches)} searches · ${formatNumber(e.uniqueTerms)} distinct terms`}>
        <MiniTable
          selectable
          remember={false}
          columnsButton
          columns={[
            { key: "term", label: "Search term", render: (t) => <span className="font-medium text-ink">{t.term}</span> },
            { key: "times", label: "Times", render: (t) => formatNumber(t.times), exportValue: (t) => t.times },
            { key: "results", label: "Results found", render: (t) => (t.results == null ? "—" : formatNumber(t.results)) },
            { key: "lastAt", label: "Last searched", render: (t) => formatDateTime(t.lastAt), exportValue: (t) => t.lastAt },
          ]}
          rows={e.topTerms.map((t) => ({ ...t, id: t.term }))}
          empty="No searches tracked for this customer."
          exportName={`customer-${c.id}-search-terms`}
        />
      </Section>
    </div>
  );

  const crmSection = (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section title="Leads" description={crm.leads.length ? `${crm.leads.length} lead${crm.leads.length === 1 ? "" : "s"} for this mobile` : "No lead for this mobile"}>
        <CardBody>
          <List
            items={crm.leads}
            empty="Not in the lead sheet."
            render={(l) => (
              <li key={l.id} className="py-2">
                <div className="flex items-center justify-between gap-2">
                  <Link href={`/admin/crm/leads/${l.id}`} className="font-medium text-brand-700 hover:underline">
                    {l.code || `Lead ${l.id}`}
                  </Link>
                  <StatusBadge status={l.status} />
                </div>
                <p className="text-xs text-ink-muted">{[l.source, l.agent && `Agent: ${l.agent}`, l.priority, formatDate(l.createdAt)].filter(Boolean).join(" · ")}</p>
                {(l.productInterest || l.lastNote) && <p className="mt-1 text-ink-soft">{[l.productInterest && `Interest: ${l.productInterest}`, l.lastNote].filter(Boolean).join(" — ")}</p>}
                {l.nextFollowUp && <p className="text-xs text-warning-ink">Follow-up {formatDate(l.nextFollowUp)}</p>}
              </li>
            )}
          />
        </CardBody>
      </Section>
      <Section title="Recent calls">
        <CardBody>
          <List
            items={crm.calls?.slice(0, 8)}
            empty="No calls logged."
            render={(call) => (
              <li key={call.id} className="py-1.5">
                <p className="font-medium text-ink">
                  {call.status || "Call"} <span className="font-normal text-ink-muted">· {formatDateTime(call.at)}</span>
                </p>
                <p className="text-xs text-ink-soft">{[call.note, call.agent].filter(Boolean).join(" — ")}</p>
              </li>
            )}
          />
        </CardBody>
      </Section>
      {data.agronomist && (
        <Section title="Krishi Salahkar (AI) chats" description={`${data.agronomist.chats} chat${data.agronomist.chats === 1 ? "" : "s"} · last ${formatDateTime(data.agronomist.lastMessageAt)}`}>
          <CardBody>
            <Facts
              items={[
                { label: "Summary", value: data.agronomist.summary || "—" },
                { label: "Problem", value: data.agronomist.problem || "—" },
                { label: "Product interest", value: data.agronomist.productInterest || "—" },
                { label: "Crop", value: data.agronomist.crop || "—" },
              ]}
            />
          </CardBody>
        </Section>
      )}
      {full && (
        <>
          <Section title="Support tickets">
            <CardBody>
              <List
                items={data.tickets}
                empty="No tickets."
                render={(t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2 py-2">
                    <Link href={`/admin/support/${t.id}`} className="truncate text-brand-700 hover:underline">
                      {t.subject}
                    </Link>
                    <StatusBadge status={t.status} />
                  </li>
                )}
              />
            </CardBody>
          </Section>
          <Section title="Reviews">
            <CardBody>
              <List
                items={data.reviews}
                empty="No reviews."
                render={(r) => (
                  <li key={r.id} className="py-2">
                    <p className="font-medium text-ink">
                      {"★".repeat(r.rating)}
                      <span className="text-ink-muted">{"★".repeat(Math.max(0, 5 - r.rating))}</span> <span className="font-normal text-ink-soft">{r.product}</span>
                    </p>
                    {r.comment && <p className="text-ink-soft">{r.comment}</p>}
                  </li>
                )}
              />
            </CardBody>
          </Section>
        </>
      )}
    </div>
  );

  const money = full && (
    <div className="space-y-4">
      <Section title="Returns">
        <MiniTable
          selectable
          remember={false}
          columnsButton
          columns={[
            { key: "returnId", label: "Return", render: (r) => <Link href={`/admin/returns/${r.id}`} className="font-mono text-xs text-brand-700 hover:underline">{r.returnId || r.id}</Link>, exportValue: (r) => r.returnId || r.id },
            { key: "product", label: "Product", wrap: true, render: (r) => r.product },
            { key: "reason", label: "Reason", render: (r) => r.reason || "—" },
            { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
            { key: "refundAmount", label: "Refund", render: (r) => formatINR(r.refundAmount), exportValue: (r) => r.refundAmount },
          ]}
          rows={data.returns ?? []}
          empty="No returns."
          exportName={`customer-${c.id}-returns`}
        />
      </Section>
      <Section title="Wallet transactions">
        <MiniTable
          selectable
          remember={false}
          columnsButton
          columns={[
            { key: "createdAt", label: "Date", render: (w) => formatDateTime(w.createdAt), exportValue: (w) => w.createdAt },
            { key: "type", label: "Type", render: (w) => <StatusBadge status={w.type} /> },
            { key: "orderId", label: "Order", render: (w) => w.orderId || "—" },
            { key: "remark", label: "Remark", wrap: true, render: (w) => w.remark || "—" },
            { key: "amount", label: "Amount", render: (w) => formatINR(w.amount), exportValue: (w) => w.amount },
            { key: "balance", label: "Balance", render: (w) => formatINR(w.balance), exportValue: (w) => w.balance },
          ]}
          rows={data.wallet ?? []}
          empty="No wallet activity."
        />
      </Section>
    </div>
  );

  const score = data.score;
  const about = (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section title="Profile" actions={!full && <Badge tone="neutral">Limited view</Badge>}>
        <CardBody>
          <Facts
            items={[
              {
                label: "Mobile",
                value: c.mobile ? (
                  <a href={`tel:+91${String(c.mobile).slice(-10)}`} className="inline-flex items-center gap-1 font-mono text-brand-700 hover:underline">
                    <Phone className="size-3.5" aria-hidden /> {c.mobile}
                  </a>
                ) : null,
              },
              c.alternateMobile && { label: "Alternate mobile", value: c.alternateMobile },
              full && { label: "Email", value: c.email || "—" },
              { label: "Location", value: [c.city, c.state, c.pincode].filter(Boolean).join(", ") || "—" },
              { label: "Customer type", value: c.customerType || "Farmer" },
              { label: "Crop · season", value: [c.crop, c.season].filter(Boolean).join(" · ") || "—" },
              (c.soil || c.water) && { label: "Soil · water", value: [c.soil, c.water].filter(Boolean).join(" · ") },
              c.landHolding && { label: "Land holding", value: c.landHolding },
              { label: "Preferred payment", value: PAYMENT_LABELS[s.preferredPayment] ?? s.preferredPayment ?? "—" },
              { label: "Customer since", value: formatDate(c.joinedAt) },
              { label: "Last login", value: formatDateTime(c.lastLoginAt) },
              full && { label: "Login method", value: c.loginMethod || "—" },
            ]}
          />
        </CardBody>
      </Section>
      <Section title="Score Management score" description="Same formula as Score Management (0–100)." actions={score && <Badge tone={RATING_TONE[score.rating] ?? "neutral"}>{score.rating}</Badge>}>
        <CardBody className="space-y-3">
          {score ? (
            <>
              <div className="flex items-end gap-2">
                <span className="text-3xl font-semibold text-ink tabular">{score.score.toFixed(2)}</span>
                <span className="pb-1 text-sm text-ink-muted">/ 100</span>
              </div>
              <ProgressBar value={score.score} tone={barTone(score.score)} label="Customer score" />
              <details className="rounded-lg border border-line px-3 py-2 text-sm">
                <summary className="cursor-pointer font-medium text-ink select-none">How it is made</summary>
                <ul className="mt-2 space-y-2">
                  {score.breakdown.map((m) => (
                    <li key={m.key}>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className={cn("text-ink-soft", m.score == null && "text-ink-muted")}>{m.label}</span>
                        <span className="shrink-0 text-xs text-ink-muted tabular">{m.score == null ? "no data" : `${m.score} × ${m.weight}% = ${m.points} pts`}</span>
                      </div>
                      {m.score != null && <ProgressBar value={m.score} tone={barTone(m.score)} className="h-1.5" label={m.label} />}
                    </li>
                  ))}
                </ul>
              </details>
            </>
          ) : (
            <p className="text-sm text-ink-muted">Score could not be calculated right now.</p>
          )}
        </CardBody>
      </Section>
    </div>
  );

  const timeline = (
    <Section title="Timeline" description="Orders, CRM calls and lead updates in one feed, newest first.">
      <CardBody>
        <Timeline items={data.timeline.map((t, i) => ({ id: `${t.kind}-${i}`, title: t.title, description: t.detail, meta: formatDateTime(t.at), tone: t.tone }))} />
      </CardBody>
    </Section>
  );

  const tabs = [
    { key: "c360-orders", label: "Orders", count: data.orders.length, content: orders },
    { key: "c360-products", label: "Products & Interests", count: data.products.length, content: products },
    { key: "c360-activity", label: "Activity & Searches", content: activity },
    { key: "c360-crm", label: full ? "CRM & Support" : "CRM", count: crm.leads.length || undefined, content: crmSection },
    full && { key: "c360-money", label: "Returns & Wallet", count: data.returns?.length || undefined, content: money },
    { key: "c360-about", label: "About & Score", content: about },
    { key: "c360-timeline", label: "Timeline", count: data.timeline.length || undefined, content: timeline },
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      {/* Segment and what to do next, as one slim row. */}
      <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3 sm:flex-row sm:items-start">
        <div className="flex shrink-0 items-center gap-2 sm:w-56">
          <Badge tone={data.segment.tone}>{data.segment.label}</Badge>
          <span className="text-xs text-ink-muted sm:hidden">{data.segment.hint}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="hidden text-xs text-ink-muted sm:block">{data.segment.hint}</p>
          {insights.length ? (
            <ul className="mt-1 flex flex-wrap gap-2">
              {insights.map((i) => {
                const Icon = INSIGHT_ICON[i.tone] ?? Info;
                return (
                  <li key={i.text} className={cn("flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs", INSIGHT_TONE[i.tone] ?? INSIGHT_TONE.info)}>
                    <Icon className="mt-px size-3.5 shrink-0" aria-hidden />
                    <span>{i.text}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-1 text-xs text-ink-muted">No open signals for this customer right now.</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tiles.map((t) => (
          <Tile key={t.label} {...t} />
        ))}
      </div>

      <ProfileTabs tabs={tabs} />
    </div>
  );
}
