import Link from "next/link";
import { checkPermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getBills, getExpenses, getPurchaseHistory, getVendor, getVendorPayments } from "@/lib/services/admin/finance-purchases";
import { LinkTabs, Notice, PageHeader, StatCard, StatGrid } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { PermissionDenied } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, BOOKS_PERMISSION, BooksTable, td, tdR, th, thR } from "@/components/admin/finance/books/books-parts";
import { Field, HistoryList, PURCHASES, rupee, StatusBadge } from "@/components/admin/finance/purchases/purchase-parts";
import { TREATMENT_LABEL } from "@/components/admin/finance/purchases/purchase-forms";

export const metadata = { title: "Vendor" };

const TABS = ["overview", "bills", "payments", "expenses", "history"];

export default async function VendorPage({ params, searchParams }) {
  const { user, allowed } = await checkPermission(BOOKS_PERMISSION);
  if (!allowed) return (<><PageHeader title="Vendor" /><PermissionDenied module="Accounts" /></>);
  const { id } = await params;
  const sp = await searchParams;
  const tab = TABS.includes(sp.tab) ? sp.tab : "overview";
  const vendor = await getVendor(id, user);
  if (!vendor.ok) return (<><PageHeader title="Vendor" /><Notice tone="warning">{vendor.message}</Notice></>);
  const v = vendor.data;
  const sub = tab === "bills" ? await getBills({ vendorId: id }, user)
    : tab === "payments" ? await getVendorPayments({ vendorId: id }, user)
      : tab === "expenses" ? await getExpenses({ vendorId: id, from: "2026-04-01" }, user)
        : tab === "history" ? await getPurchaseHistory("vendor", id, user) : null;
  const base = `${PURCHASES}/vendors/${v.id}`;
  const canAdd = can(user, BOOKS_PERMISSION, "add");

  return (
    <>
      <div className="mb-2 text-sm"><Link href={`${PURCHASES}/vendors`} className="text-[#408dfb] hover:underline">← All Vendors</Link></div>
      <PageHeader
        title={v.displayName}
        description={v.companyName ?? undefined}
        actions={(
          <div className="flex flex-wrap gap-2">
            {can(user, BOOKS_PERMISSION, "edit") && <ButtonLink href={`${base}/edit`}>Edit</ButtonLink>}
            {canAdd && <ButtonLink href={`${PURCHASES}/bills/new?vendorId=${v.id}`}>New Bill</ButtonLink>}
            {canAdd && <ButtonLink href={`${PURCHASES}/payments/new?vendorId=${v.id}`} variant="primary">Record Payment</ButtonLink>}
          </div>
        )}
      />
      <LinkTabs tabs={TABS.map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1), href: t === "overview" ? base : `${base}?tab=${t}` }))} active={tab} />

      {tab === "overview" && (
        <>
          <StatGrid className="mb-4">
            <StatCard label="Outstanding payables" value={rupee(v.payables)} tone={v.payables > 0 ? "warning" : "brand"} />
            <StatCard label="Unused credits" value={rupee(v.unusedCredits)} />
            <StatCard label="Payment terms" value={v.paymentTermsDays ? `Net ${v.paymentTermsDays}` : "Due on receipt"} />
          </StatGrid>
          <Card className="px-5 py-4">
            <dl>
              <Field label="GST treatment">{TREATMENT_LABEL[v.gstTreatment] ?? v.gstTreatment}</Field>
              <Field label="GSTIN">{v.gstin}</Field>
              <Field label="Legal name">{v.legalName}</Field>
              <Field label="Source of supply">{v.sourceState}</Field>
              <Field label="PAN">{v.pan}</Field>
              <Field label="MSME registered">{v.msme ? "Yes" : "No"}</Field>
              <Field label="TDS">{v.tdsSection ? `${v.tdsSection} @ ${v.tdsRate}%` : null}</Field>
              <Field label="Email">{v.email}</Field>
              <Field label="Phone">{v.phone}</Field>
              <Field label="Address">{v.address}</Field>
              <Field label="Bank details">{v.bankDetails}</Field>
              <Field label="Opening balance">{v.openingBalance ? rupee(v.openingBalance) : null}</Field>
              <Field label="Remarks">{v.remarks}</Field>
              <Field label="Status">{v.isActive ? "Active" : "Inactive"}</Field>
            </dl>
          </Card>
        </>
      )}

      {sub && !sub.ok && <Notice tone="warning">{sub.message}</Notice>}

      {tab === "bills" && sub?.ok && (
        <Card>
          <BooksTable>
            <thead><tr><th className={th}>Date</th><th className={th}>Bill#</th><th className={th}>Status</th><th className={th}>Due date</th><th className={thR}>Amount</th><th className={thR}>Balance due</th></tr></thead>
            <tbody>
              {sub.data.rows.length === 0 && <tr><td colSpan={6} className={cn(td, "py-8 text-center text-ink-muted")}>No bills.</td></tr>}
              {sub.data.rows.map((b) => (
                <tr key={b.id}>
                  <td className={td}>{formatDate(b.billDate)}</td>
                  <td className={td}><Link href={`${PURCHASES}/bills/${b.id}`} className="text-[#408dfb] hover:underline">{b.billNo}</Link></td>
                  <td className={td}><StatusBadge status={b.status} dueDate={b.dueDate} /></td>
                  <td className={td}>{formatDate(b.dueDate)}</td>
                  <td className={tdR}><Amount value={b.payable} /></td>
                  <td className={tdR}><Amount value={b.balanceDue} /></td>
                </tr>
              ))}
            </tbody>
          </BooksTable>
        </Card>
      )}

      {tab === "payments" && sub?.ok && (
        <Card>
          <BooksTable>
            <thead><tr><th className={th}>Date</th><th className={th}>Payment#</th><th className={th}>Mode</th><th className={th}>Reference</th><th className={thR}>Amount</th><th className={thR}>Unused</th></tr></thead>
            <tbody>
              {sub.data.rows.length === 0 && <tr><td colSpan={6} className={cn(td, "py-8 text-center text-ink-muted")}>No payments.</td></tr>}
              {sub.data.rows.map((p) => (
                <tr key={p.id} className={cn(p.status === "void" && "opacity-55")}>
                  <td className={td}>{formatDate(p.date)}</td>
                  <td className={td}><Link href={`${PURCHASES}/payments/${p.id}`} className="text-[#408dfb] hover:underline">{p.paymentNo}</Link></td>
                  <td className={td}>{p.mode}</td>
                  <td className={td}>{p.reference ?? ""}</td>
                  <td className={tdR}><Amount value={p.amount} /></td>
                  <td className={tdR}><Amount value={p.unused} /></td>
                </tr>
              ))}
            </tbody>
          </BooksTable>
        </Card>
      )}

      {tab === "expenses" && sub?.ok && (
        <Card>
          <BooksTable>
            <thead><tr><th className={th}>Date</th><th className={th}>Account</th><th className={th}>Paid through</th><th className={th}>Invoice#</th><th className={thR}>Amount</th></tr></thead>
            <tbody>
              {sub.data.rows.length === 0 && <tr><td colSpan={5} className={cn(td, "py-8 text-center text-ink-muted")}>No expenses.</td></tr>}
              {sub.data.rows.map((e) => (
                <tr key={e.id}>
                  <td className={td}><Link href={`${PURCHASES}/expenses/${e.id}`} className="text-[#408dfb] hover:underline">{formatDate(e.date)}</Link></td>
                  <td className={td}>{e.expenseAccountName}</td>
                  <td className={td}>{e.paidThroughName}</td>
                  <td className={td}>{e.invoiceNo ?? ""}</td>
                  <td className={tdR}><Amount value={e.total} /></td>
                </tr>
              ))}
            </tbody>
          </BooksTable>
        </Card>
      )}

      {tab === "history" && sub && <Card className="px-5 py-4"><HistoryList result={sub} /></Card>}
    </>
  );
}
