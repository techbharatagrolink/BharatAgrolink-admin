import Link from "next/link";
import { Eye, IndianRupee, PackageX, ShoppingBag, ShoppingCart, SquarePen, Trophy } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { formatINR, formatNumber, formatPercent } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AnalyticsLoadState, RangeNote, Tip, TrackingNote, analyticsPage, rangeParams } from "@/components/admin/analytics/analytics-parts";
import { KpiTiles } from "@/components/admin/analytics/kpi-tiles";
import { SectionTabs } from "@/components/admin/analytics/section-tabs";

export const metadata = { title: "Product Performance" };

const productHref = (id) => `/admin/products/${encodeURIComponent(id)}`;
/** Viewed this often but rarely added to cart: worth a look at price, pictures or description. */
const ATTENTION_MIN_VIEWS = 10;
const ATTENTION_MAX_CART_RATE = 5;

function ProductName({ r }) {
  return (
    <Link href={productHref(r.productId)} className="font-medium text-brand-700 hover:underline">
      {r.name}
    </Link>
  );
}

/** Horizontal bars for a short ranked list. */
function BarList({ items, value, format, color = "bg-brand-600", empty }) {
  if (!items.length) return <p className="text-sm text-ink-muted">{empty}</p>;
  const max = Math.max(...items.map(value), 1);
  return (
    <ol className="space-y-2.5">
      {items.map((r, i) => (
        <li key={r.productId} className="min-w-0">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="flex min-w-0 items-baseline gap-1.5">
              <span className="w-4 shrink-0 text-xs text-ink-muted tabular">{i + 1}</span>
              <Link href={productHref(r.productId)} className="truncate text-ink hover:text-brand-700 hover:underline" title={r.name}>
                {r.name}
              </Link>
            </span>
            <span className="shrink-0 font-semibold text-ink tabular">{format(value(r))}</span>
          </div>
          <div className="mt-1 ml-5.5 h-1.5 overflow-hidden rounded-full bg-neutral-bg" aria-hidden>
            <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(3, (value(r) / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

const productColumns = [
  { key: "name", label: "Product", wrap: true, render: (r) => <ProductName r={r} />, exportValue: (r) => r.name },
  { key: "views", label: "Views", render: (r) => formatNumber(r.views) },
  { key: "addToCart", label: "Cart Adds", render: (r) => formatNumber(r.addToCart) },
  { key: "cartRate", label: "Add-to-Cart Rate %", render: (r) => formatPercent(r.cartRate) },
  { key: "orders", label: "Orders", render: (r) => formatNumber(r.orders) },
  { key: "qty", label: "Qty Sold", render: (r) => formatNumber(r.qty) },
  { key: "revenue", label: "Sales Amount", render: (r) => formatINR(r.revenue) },
  { key: "wishlistAdds", label: "Wishlisted", render: (r) => formatNumber(r.wishlistAdds) },
  { key: "outOfStockViews", label: "Out-of-Stock Views", render: (r) => (r.outOfStockViews ? <span className="font-medium text-danger-ink">{formatNumber(r.outOfStockViews)}</span> : "0"), exportValue: (r) => r.outOfStockViews },
  {
    key: "open",
    label: "Actions",
    export: false,
    render: (r) => (
      <ButtonLink href={productHref(r.productId)} variant="outline" size="xs" title="Open product">
        <SquarePen className="size-3.5" aria-hidden />
        View
      </ButtonLink>
    ),
  },
];

/** Product Performance: views, add to cart, orders and revenue per product, and frequently bought together. */
export default async function AnalyticsProductsPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const page = await analyticsPage({ screen: "products", title: "Product Performance", description: "Views, add to cart, orders and revenue per product.", searchParams: sp });
  if (page.denied) return page.denied;

  const result = await loadAnalytics(page.user, "products", rangeParams(sp));
  const blocked = AnalyticsLoadState({ result, what: "product performance" });
  if (blocked)
    return (
      <>
        {page.header(null)}
        {blocked}
      </>
    );

  const { range, trackingSince, products, boughtTogether } = result.data;
  const sum = (k) => products.reduce((t, p) => t + (Number(p[k]) || 0), 0);
  const views = sum("views");
  const carts = sum("addToCart");
  const topSellers = [...products].filter((p) => p.revenue > 0).sort((a, b) => b.revenue - a.revenue).slice(0, 6);
  const mostViewed = [...products].filter((p) => p.views > 0).sort((a, b) => b.views - a.views).slice(0, 6);
  // Needs attention: viewed a lot but rarely carted, or wanted while out of stock.
  const lowCart = products.filter((p) => p.views >= ATTENTION_MIN_VIEWS && (p.cartRate ?? 0) <= ATTENTION_MAX_CART_RATE);
  const outOfStock = products.filter((p) => p.outOfStockViews > 0).sort((a, b) => b.outOfStockViews - a.outOfStockViews);
  const attention = [...new Map([...outOfStock, ...lowCart].map((p) => [p.productId, p])).values()];

  return (
    <>
      {page.header(range)}
      <RangeNote range={{ ...range, comparison: null }} />
      <TrackingNote range={range} since={trackingSince} what="Product views, add-to-cart and wishlist figures" />

      <KpiTiles
        cols={5}
        items={[
          { label: "Sales Amount", value: formatINR(sum("revenue")), icon: IndianRupee, tone: "brand", hint: `${formatNumber(sum("qty"))} units sold` },
          { label: "Orders", value: formatNumber(sum("orders")), icon: ShoppingBag, tone: "success", hint: `${formatNumber(products.filter((p) => p.orders > 0).length)} products ordered` },
          { label: "Product Views", value: formatNumber(views), icon: Eye, tone: "info", hint: `${formatNumber(products.filter((p) => p.views > 0).length)} products viewed` },
          { label: "Cart Adds", value: formatNumber(carts), icon: ShoppingCart, tone: "warning", hint: views ? `${formatPercent((carts / views) * 100)} of views` : undefined },
          { label: "Out-of-Stock Views", value: formatNumber(sum("outOfStockViews")), icon: PackageX, tone: sum("outOfStockViews") ? "danger" : "neutral", hint: `${formatNumber(outOfStock.length)} products to restock` },
        ]}
      />

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Top Sellers" description="By sales amount in this period." actions={<Trophy className="size-4 text-warning-ink" aria-hidden />} />
          <CardBody>
            <BarList items={topSellers} value={(r) => r.revenue} format={(v) => formatINR(v)} empty="No sales in this period." />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Most Viewed" description="By product page views in this period." actions={<Eye className="size-4 text-info-ink" aria-hidden />} />
          <CardBody>
            <BarList items={mostViewed} value={(r) => r.views} format={(v) => `${formatNumber(v)} views`} color="bg-info-ink" empty="No product views in this period." />
          </CardBody>
        </Card>
      </div>

      <SectionTabs
        tabs={[
          {
            key: "all",
            label: "All Products",
            count: products.length,
            content: (
              <Card>
                <CardHeader title="Products" description="Website views and cart adds, with orders and sales from orders placed. Top 500 by sales." />
                <MiniTable
                  selectable
                  remember={false}
                  columnsButton
                  columns={productColumns}
                  rows={products.map((p) => ({ id: p.productId, ...p }))}
                  empty="No product activity in this period."
                  exportName={page.exportable ? "product-performance" : undefined}
                />
                <Tip>High views with a low add-to-cart rate point to price, images or description; out-of-stock views indicate demand to restock.</Tip>
              </Card>
            ),
          },
          {
            key: "attention",
            label: "Needs Attention",
            count: attention.length,
            content: (
              <Card>
                <CardHeader
                  title="Needs Attention"
                  description={`Wanted while out of stock, or viewed ${ATTENTION_MIN_VIEWS}+ times with an add-to-cart rate of ${ATTENTION_MAX_CART_RATE}% or less.`}
                />
                <MiniTable
                  selectable
                  remember={false}
                  columnsButton
                  columns={[
                    productColumns[0],
                    {
                      key: "why",
                      label: "Why",
                      wrap: true,
                      render: (r) => (
                        <span className="flex flex-wrap gap-1">
                          {r.outOfStockViews > 0 && <Badge tone="danger">Out of stock · {formatNumber(r.outOfStockViews)} views</Badge>}
                          {r.views >= ATTENTION_MIN_VIEWS && (r.cartRate ?? 0) <= ATTENTION_MAX_CART_RATE && <Badge tone="warning">Low cart rate · {formatPercent(r.cartRate ?? 0)}</Badge>}
                        </span>
                      ),
                      exportValue: (r) =>
                        [r.outOfStockViews > 0 ? `Out of stock (${r.outOfStockViews} views)` : null, r.views >= ATTENTION_MIN_VIEWS && (r.cartRate ?? 0) <= ATTENTION_MAX_CART_RATE ? `Low cart rate (${r.cartRate ?? 0}%)` : null]
                          .filter(Boolean)
                          .join("; "),
                    },
                    ...productColumns.slice(1),
                  ]}
                  rows={attention.map((p) => ({ id: p.productId, ...p }))}
                  empty="Nothing needs attention in this period."
                  exportName={page.exportable ? "products-needing-attention" : undefined}
                />
                <Tip>Restock products shown out of stock first; for low cart rates, check the price against similar products, the pictures and the description.</Tip>
              </Card>
            ),
          },
          {
            key: "together",
            label: "Bought Together",
            count: boughtTogether.length,
            content: (
              <Card>
                <CardHeader title="Frequently Bought Together" description="Pairs of products found in the same order in the last 365 days." />
                <MiniTable
                  selectable
                  remember={false}
                  columnsButton
                  columns={[
                    { key: "productA", label: "Product", wrap: true },
                    { key: "productB", label: "Combo Product", wrap: true },
                    { key: "together", label: "Combo Orders", render: (r) => formatNumber(r.together) },
                    { key: "confidenceAB", label: "Attach Rate %", render: (r) => formatPercent(r.confidenceAB) },
                    {
                      key: "lift",
                      label: "Combo Strength",
                      render: (r) => <Badge tone={r.lift >= 3 ? "success" : r.lift >= 1.5 ? "info" : "neutral"}>{`${r.lift >= 3 ? "High" : r.lift >= 1.5 ? "Medium" : "Low"} · ${Number(r.lift).toFixed(1)}×`}</Badge>,
                      exportValue: (r) => Number(r.lift).toFixed(2),
                    },
                  ]}
                  rows={boughtTogether.map((b, i) => ({ id: `${i}`, ...b }))}
                  empty="Not enough multi-product orders yet."
                  exportName={page.exportable ? "frequently-bought-together" : undefined}
                />
                <Tip>
                  Combo Orders = orders that had both products. Attach Rate % = share of orders with the first product that also had the combo product. Combo Strength compares this with chance
                  (2× = bought together twice as often as expected). Use High-strength pairs for combo offers.
                </Tip>
              </Card>
            ),
          },
        ]}
      />
    </>
  );
}
