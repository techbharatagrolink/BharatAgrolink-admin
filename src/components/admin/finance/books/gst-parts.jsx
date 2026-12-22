"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { reconcileGstr2bAction } from "@/lib/actions/admin/finance-books";
import { cn } from "@/lib/utils";
import { BOOKS, BooksTable, td, tdR, th, thR } from "./books-parts";

const fmt = (v) => { const n = Number(v) || 0; return n === 0 ? "—" : n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };

/** Downloads the GSTR-1 JSON (portal offline-tool format) as a file. */
export function DownloadJson({ data, fileName }) {
  const save = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <Button size="sm" variant="primary" onClick={save}><Download className="size-4" aria-hidden /> Download JSON</Button>;
}

const STATUS = {
  matched: { label: "Matched", tone: "success" },
  mismatch: { label: "Amount differs", tone: "warning" },
  only_2b: { label: "Only in 2B", tone: "danger" },
  only_books: { label: "Only in books", tone: "info" },
};
const LINK = { bill: "purchases/bills", expense: "purchases/expenses", credit: "purchases/vendor-credits" };

/** Upload the GSTR-2B JSON for a month and match it with our bills, expenses and vendor credits. */
export function Gstr2bReconcile({ defaultMonth }) {
  const [pending, start] = useTransition();
  const [month, setMonth] = useState(defaultMonth);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState(null);
  const [filter, setFilter] = useState("all");
  const submit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      setMessage("");
      const r = await reconcileGstr2bAction(fd);
      if (!r.ok) { setResult(null); setMessage(r.message); return; }
      setResult(r.data);
      setFilter("all");
    });
  };
  const rows = result ? result.rows.filter((r) => filter === "all" || r.status === filter) : [];
  const side = (x) => (x ? (
    <>
      <div>{x.invNo || "—"} <span className="text-xs text-ink-muted">{x.date}</span></div>
      <div className="text-xs text-ink-muted">Taxable {fmt(x.taxable)} · Tax {fmt((Number(x.igst) || 0) + (Number(x.cgst) || 0) + (Number(x.sgst) || 0))}</div>
    </>
  ) : <span className="text-ink-muted">—</span>);

  return (
    <div>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3 border-b border-line px-4 py-3">
        <label className="text-xs text-ink-muted">Return month<Input type="month" name="month" value={month} onChange={(e) => setMonth(e.target.value)} className="mt-1" required /></label>
        <label className="text-xs text-ink-muted">GSTR-2B JSON<Input type="file" name="file" accept=".json,application/json" className="mt-1" required /></label>
        <Button type="submit" size="sm" variant="primary" loading={pending}>Reconcile</Button>
        <span className="text-xs text-ink-muted">GST portal → Returns → GSTR-2B → pick the month → Download JSON.</span>
      </form>
      {message && <p className="px-4 py-3 text-sm text-danger-ink">{message}</p>}
      {result && (
        <>
          <div className="grid gap-3 px-4 py-3 sm:grid-cols-2">
            <div className="rounded border border-line p-3 text-sm">
              <div className="mb-1 font-semibold">ITC as per GSTR-2B (available)</div>
              IGST {fmt(result.portalItc.igst)} · CGST {fmt(result.portalItc.cgst)} · SGST {fmt(result.portalItc.sgst)}
            </div>
            <div className="rounded border border-line p-3 text-sm">
              <div className="mb-1 font-semibold">ITC as per our books ({result.month})</div>
              IGST {fmt(result.booksItc.igst)} · CGST {fmt(result.booksItc.cgst)} · SGST {fmt(result.booksItc.sgst)}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 px-4 pb-3">
            {["all", "matched", "mismatch", "only_2b", "only_books"].map((k) => (
              <button key={k} type="button" onClick={() => setFilter(k)}
                className={cn("rounded-full border px-3 py-1 text-xs", filter === k ? "border-[#408dfb] bg-[#408dfb] text-white" : "border-line text-ink-soft")}>
                {k === "all" ? `All (${result.rows.length})` : `${STATUS[k].label} (${result.counts[k] ?? 0})`}
              </button>
            ))}
          </div>
          <BooksTable>
            <thead>
              <tr><th className={th}>Status</th><th className={th}>Provider</th><th className={th}>As per GSTR-2B</th><th className={th}>As per books</th><th className={thR}>Tax difference</th></tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={5} className={cn(td, "py-6 text-center text-ink-muted")}>Nothing here.</td></tr>}
              {rows.map((r, i) => {
                const who = r.portal ?? r.books;
                return (
                  <tr key={i}>
                    <td className={td}>
                      <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                      {r.portal && !r.portal.itcAvailable && <div className="mt-1 text-xs text-warning-ink">ITC not available</div>}
                      {r.portal?.reverseCharge && <div className="mt-1 text-xs text-ink-muted">Reverse charge</div>}
                    </td>
                    <td className={td}><div>{who.name || "—"}</div><div className="text-xs text-ink-muted">{who.gstin}</div></td>
                    <td className={td}>{side(r.portal)}</td>
                    <td className={td}>
                      {r.books ? <Link href={`${BOOKS}/${LINK[r.books.link.kind]}/${r.books.link.id}`} className="text-[#408dfb] hover:underline">{side(r.books)}</Link> : side(null)}
                      {r.books && <div className="text-xs text-ink-muted">{r.books.type}</div>}
                    </td>
                    <td className={cn(tdR, r.diffTax ? "text-danger-ink" : "")}>{fmt(r.diffTax)}</td>
                  </tr>
                );
              })}
            </tbody>
          </BooksTable>
          <p className="px-4 py-3 text-xs text-ink-muted">
            Only in 2B: the provider filed it but we have not booked it; add the bill or expense. Only in books: the provider has not filed it yet;
            hold that ITC until it shows in 2B. Amount differs: check the invoice and correct whichever side is wrong.
          </p>
        </>
      )}
    </div>
  );
}
