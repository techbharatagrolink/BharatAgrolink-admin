import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getVendors, VENDOR_STATUSES } from "@/lib/services/admin/finance-purchases";
import { LinkTabs, Notice, PageHeader } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/form";
import { Button, ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { listHref, PURCHASES } from "@/components/admin/finance/purchases/purchase-parts";
import { TREATMENT_LABEL } from "@/components/admin/finance/purchases/purchase-forms";

export const metadata = { title: "Providers" };

const TABS = { active: "Active Providers", inactive: "Inactive", all: "All" };

export default async function VendorsPage({ searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Providers" /><PermissionDenied module="Accounts" /></>);
  const sp = await searchParams;
  const status = VENDOR_STATUSES.includes(sp.status) ? sp.status : "active";
  const q = typeof sp.q === "string" ? sp.q : "";
  const result = await getVendors({ status, q }, user);
  const rows = result.ok ? result.data ?? [] : [];
  const base = `${PURCHASES}/vendors`;

  return (
    <>
      <PageHeader
        title="Providers"
        description="People and companies we buy from. Payables are the unpaid balance of their bills."
        actions={can(user, BOOKS_PERMISSION, "add") && <ButtonLink href={`${base}/new`} variant="primary">+ New</ButtonLink>}
      />
      <LinkTabs tabs={VENDOR_STATUSES.map((s) => ({ value: s, label: TABS[s], href: listHref(base, { status: s, q }) }))} active={status} />
      {!result.ok ? <Notice tone="warning">{result.message}</Notice> : (
        <Card>
          <form method="get" className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
            <input type="hidden" name="status" value={status} />
            <Input name="q" defaultValue={q} placeholder="Search name, company, GSTIN, phone" className="w-72" />
            <Button type="submit" size="sm">Search</Button>
            <span className="ml-auto text-xs text-ink-muted">{rows.length} provider{rows.length === 1 ? "" : "s"}</span>
          </form>
          <BooksTable>
            <thead>
              <tr>
                <th className={th}>Name</th>
                <th className={th}>Company</th>
                <th className={th}>GST</th>
                <th className={th}>Phone</th>
                <th className={thR}>Entries</th>
                <th className={thR}>Total spent (₹)</th>
                <th className={th}>Last entry</th>
                <th className={thR}>Payables (₹)</th>
                <th className={thR}>Unused credits (₹)</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td className={cn(td, "py-8 text-center text-ink-muted")} colSpan={9}>No providers here yet.</td></tr>}
              {rows.map((v) => (
                <tr key={v.id} className={cn(!v.isActive && "opacity-55")}>
                  <td className={td}>
                    <Link href={`${base}/${v.id}`} className="text-[#408dfb] hover:underline">{v.displayName}</Link>
                    {v.msme && <Badge tone="info" className="ml-2">MSME</Badge>}
                  </td>
                  <td className={td}>{v.companyName ?? ""}</td>
                  <td className={cn(td, "text-xs")}>
                    <div>{TREATMENT_LABEL[v.gstTreatment] ?? v.gstTreatment}</div>
                    {v.gstin && <div className="tabular text-ink-muted">{v.gstin}</div>}
                  </td>
                  <td className={td}>{v.phone ?? ""}</td>
                  <td className={tdR}>{v.entries ? <Link href={`${base}/${v.id}?tab=transactions`} className="text-[#408dfb] hover:underline">{v.entries}</Link> : "—"}</td>
                  <td className={tdR}><Amount value={v.spent} /></td>
                  <td className={cn(td, "whitespace-nowrap")}>{v.lastDate ? formatDate(v.lastDate) : "—"}</td>
                  <td className={tdR}><Amount value={v.payables} /></td>
                  <td className={tdR}><Amount value={v.unusedCredits} /></td>
                </tr>
              ))}
            </tbody>
          </BooksTable>
        </Card>
      )}
    </>
  );
}
