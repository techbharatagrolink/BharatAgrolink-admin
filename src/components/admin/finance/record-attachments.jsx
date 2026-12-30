"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Paperclip, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { ReceiptPicker } from "@/components/admin/finance/banking/line-panel";
import { attachFilesAction, removeAttachmentAction } from "@/lib/actions/admin/finance-banking";

const MAX_FILES = 5;
const kb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/**
 * Files on a bill / payment made / expense (Zoho "Attach File"): the ones already there, and Upload File or drag &
 * drop for more (PDF, JPG, PNG; at most 5, 10 MB each). The files show on the ledger entry as its original invoice.
 */
export function RecordAttachments({ entity, id, attachments = [], canEdit }) {
  const router = useRouter();
  const { notify } = useToast();
  const [files, setFiles] = useState([]);
  const [pending, start] = useTransition();
  return (
    <div className="rounded-lg border border-line bg-white p-4">
      <div className="mb-2 text-[13px] font-medium text-ink">Attachments ({attachments.length})</div>
      {attachments.length === 0 && <p className="text-xs text-ink-soft">No file attached.</p>}
      <ul className="space-y-1">
        {attachments.map((a) => (
          <li key={a.id} className="flex items-center gap-2 text-[13px]">
            <Paperclip className="size-3.5 text-ink-soft" />
            <a href={a.url} target="_blank" rel="noopener noreferrer" className="truncate text-[#408dfb] hover:underline">{a.name}</a>
            <span className="text-ink-soft">{kb(a.size)}</span>
            {canEdit && <button type="button" className="text-[#d6475d]" aria-label="Remove file" onClick={() => start(async () => {
              const r = await removeAttachmentAction(a.id);
              if (!r.ok) notify({ tone: "error", message: r.message }); else router.refresh();
            })}><Trash2 className="size-3.5" /></button>}
          </li>
        ))}
      </ul>
      {canEdit && attachments.length < MAX_FILES && (
        <div className="mt-3">
          <ReceiptPicker files={files} setFiles={setFiles} already={attachments.length} />
          {files.length > 0 && <Button type="button" size="sm" className="mt-2" loading={pending} onClick={() => start(async () => {
            const fd = new FormData();
            for (const f of files) fd.append("files", f);
            const r = await attachFilesAction(entity, id, fd);
            if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
            setFiles([]);
            notify({ tone: "success", message: "Attached." });
            router.refresh();
          })}>Attach</Button>}
        </div>
      )}
    </div>
  );
}
