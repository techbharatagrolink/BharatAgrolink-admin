import { FileText } from "lucide-react";
import { getJournalDocuments } from "@/lib/services/admin/finance-books";
import { invoiceHref } from "@/components/admin/finance/books/books-parts";
import { cn } from "@/lib/utils";

/** The vendor's own invoice file(s) behind an expense or bill, as links that open the PDF. */
export async function OriginalInvoices({ journalId, user, className }) {
  if (!journalId) return null;
  const result = await getJournalDocuments(journalId, user);
  const files = result.ok && Array.isArray(result.data) ? result.data.filter((d) => String(d.key).startsWith("file:")) : [];
  if (!files.length) return null;
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {files.map((f) => (
        <a key={f.key} href={invoiceHref({ docKey: f.key })} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-line px-3 py-1.5 text-[13px] text-[#408dfb] hover:underline">
          <FileText className="size-3.5" aria-hidden />Original invoice: {f.no}
        </a>
      ))}
    </div>
  );
}
