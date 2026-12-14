import Link from "next/link";
import { SearchX } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { globalSearch } from "@/lib/services/admin/search";
import { PageHeader } from "@/components/ui/page";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { searchHint } from "@/lib/smart-search";

export const metadata = { title: "Search" };

export default async function SearchPage({ searchParams }) {
  const user = await requireAdmin();
  const { q } = await searchParams;
  let result;
  try {
    result = await globalSearch(q, user);
  } catch (error) {
    result = { q: "", groups: [], total: 0, problem: error?.message ? `Search failed: ${error.message}` : "Search failed. Try again." };
  }
  const hint = result.q && !result.problem ? searchHint(result.q) : null;

  return (
    <>
      <PageHeader
        title={result.q && !result.problem ? `Results for “${result.q}”` : "Search"}
        description={result.problem ?? (result.q ? `${result.total} ${result.total === 1 ? "match" : "matches"} in the modules you can access${hint ? ` · ${hint}` : ""}.` : "Type a name, mobile number, order ID, AWB, SKU or lead code in the search box above.")}
      />
      {result.q && !result.problem && !result.groups.length && (
        <Card>
          <EmptyState
            icon={SearchX}
            title={`No results for “${result.q}”`}
            description="Nothing in orders, products, vendors, customers, leads, tickets, returns or payouts matches. Check the spelling, or try a 10-digit mobile number, an order ID, AWB or SKU."
          />
        </Card>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {result.groups.map((g) => (
          <Card key={g.key}>
            <CardHeader title={g.label} actions={<Link href={g.href} className="text-small font-medium text-brand-700 hover:underline">Open list</Link>} />
            <ul className="divide-y divide-line">
              {g.hits.map((h) => (
                <li key={h.id}>
                  <Link href={h.href} className="block px-4 py-2.5 transition-colors hover:bg-surface-muted">
                    <span className="block truncate text-sm font-medium text-ink">{h.title}</span>
                    <span className="block truncate text-small text-ink-muted">{h.subtitle}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </>
  );
}
