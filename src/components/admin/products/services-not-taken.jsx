import Link from "next/link";
import { formatDateTime, formatNumber } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Notice } from "@/components/ui/page";
import { StaticGrid } from "@/components/data-table/static-grid";
import { getServicesNotTaken } from "@/lib/services/admin/products";
import { QueryFilters } from "@/components/admin/parity/seller/query-filters";

const SEARCH = [{ name: "q", label: "Search", type: "search", placeholder: "Product name, SKU or seller" }];

function pageHref(baseHref, q, page) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `${baseHref}?${qs}` : baseHref;
}

/**
 * Active products without a service of `category` (Manage Orders → Sales Pitch / Marketing Not Taken pages), so the team knows whose seller to pitch the service to.
 * Server component; search + pagination through the URL (q, page).
 */
export async function ServicesNotTakenView({ user, category, serviceName, baseHref, params }) {
  const q = typeof params?.q === "string" ? params.q.trim().slice(0, 120) : "";
  const page = Math.max(1, Number(params?.page) || 1);
  const data = await getServicesNotTaken(user, { category, q, page });

  return (
    <>
      {data.message && (
        <Notice tone="danger" className="mb-4">
          {data.message}
        </Notice>
      )}
      <div className="mb-4">
        <QueryFilters fields={SEARCH} />
      </div>
      <Card>
        <CardHeader
          title={`${formatNumber(data.total)} active product${data.total === 1 ? "" : "s"} without ${serviceName}`}
          description="Neither the product nor any of its variations has this service selected. Newest updated first."
        />
        {data.rows.length ? (
          <>
            <div className="hidden border-t border-line md:block">
              <StaticGrid
                columns={[
                  { key: "product", label: "Product" },
                  { key: "sku", label: "SKU" },
                  { key: "vendor", label: "Seller" },
                  { key: "updated", label: "Last updated" },
                ]}
                rows={data.rows.map((r) => ({
                  __key: r.productId,
                  cells: {
                    product: (
                      <Link href={`/admin/products/${r.productId}`} className="font-medium text-brand-700 hover:underline">
                        {r.name || r.productId}
                      </Link>
                    ),
                    sku: <span className="font-mono text-xs text-ink-soft">{r.sku}</span>,
                    vendor: <span className="text-ink-soft">{r.vendor || "—"}</span>,
                    updated: <span className="text-ink-soft">{r.updatedAt ? formatDateTime(r.updatedAt) : "—"}</span>,
                  },
                }))}
              />
            </div>
            <ul className="space-y-2 border-t border-line p-3 md:hidden">
              {data.rows.map((r) => (
                <li key={r.productId} className="rounded-xl border border-line p-3">
                  <Link href={`/admin/products/${r.productId}`} className="font-medium text-brand-700 hover:underline">
                    {r.name || r.productId}
                  </Link>
                  <p className="text-xs text-ink-muted">
                    {r.sku} · {r.vendor || "—"}
                  </p>
                </li>
              ))}
            </ul>
            {data.pageCount > 1 && (
              <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-3 text-small">
                <span className="text-ink-muted">
                  Page {formatNumber(data.page)} of {formatNumber(data.pageCount)}
                </span>
                <div className="flex gap-3">
                  {data.page > 1 && (
                    <Link href={pageHref(baseHref, q, data.page - 1)} className="font-medium text-brand-700 hover:underline">
                      ← Previous
                    </Link>
                  )}
                  {data.page < data.pageCount && (
                    <Link href={pageHref(baseHref, q, data.page + 1)} className="font-medium text-brand-700 hover:underline">
                      Next →
                    </Link>
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          <CardBody>
            <p className="text-sm text-ink-muted">{q ? "No products match this search." : `Every active product has ${serviceName}.`}</p>
          </CardBody>
        )}
      </Card>
    </>
  );
}
