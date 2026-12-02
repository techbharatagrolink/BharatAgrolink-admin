import Link from "next/link";
import { SquarePen } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { formatINR, formatNumber, formatPercent } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AnalyticsLoadState, RangeNote, Tip, TrackingNote, analyticsPage, rangeParams } from "@/components/admin/analytics/analytics-parts";

export const metadata = { title: "Product Performance" };

const productHref = (id) => `/admin/products/${encodeURIComponent(id)}`;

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
  return (
    <>
      {page.header(range)}
      <RangeNote range={{ ...range, comparison: null }} />
      <TrackingNote range={range} since={trackingSince} what="Product views, add-to-cart and wishlist figures" />

      <Card>
        <CardHeader title="Products" description="Website views and cart adds, with orders and sales from orders placed. Top 500 by sales. Drag any column heading (except Product) to rearrange." />
        <MiniTable selectable remember={false} columnsButton
          columns={[
            {
              key: "name",
              label: "Product",
              wrap: true,
              render: (r) => (
                <Link href={productHref(r.productId)} className="font-medium text-brand-700 hover:underline">
                  {r.name}
                </Link>
              ),
              exportValue: (r) => r.name,
            },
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
          ]}
          rows={products.map((p) => ({ id: p.productId, ...p }))}
          empty="No product activity in this period."
          exportName={page.exportable ? "product-performance" : undefined}
        />
        <Tip>High views with a low add-to-cart rate point to price, images or description; out-of-stock views indicate demand to restock.</Tip>
      </Card>

      <Card className="mt-4">
        <CardHeader title="Frequently Bought Together" description="Pairs of products found in the same order in the last 365 days." />
        <MiniTable selectable remember={false} columnsButton
          columns={[
            { key: "productA", label: "Product", wrap: true },
            { key: "productB", label: "Combo Product", wrap: true },
            { key: "together", label: "Combo Orders", render: (r) => formatNumber(r.together) },
            { key: "confidenceAB", label: "Attach Rate %", render: (r) => formatPercent(r.confidenceAB) },
            {
              key: "lift",
              label: "Combo Strength",
              render: (r) => `${r.lift >= 3 ? "High" : r.lift >= 1.5 ? "Medium" : "Low"} (${Number(r.lift).toFixed(1)}×)`,
              exportValue: (r) => Number(r.lift).toFixed(2),
            },
          ]}
          rows={boughtTogether.map((b, i) => ({ id: `${i}`, ...b }))}
          empty="Not enough multi-product orders yet."
          exportName={page.exportable ? "frequently-bought-together" : undefined}
        />
        <Tip>
          Combo Orders = orders that had both products. Attach Rate % = share of orders with the first product that also had the combo product. Combo
          Strength compares this with chance (2× = bought together twice as often as expected). Use High-strength pairs for combo offers and “Frequently bought together” suggestions.
        </Tip>
      </Card>
    </>
  );
}
