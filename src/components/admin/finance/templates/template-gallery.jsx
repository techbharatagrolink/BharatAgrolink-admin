"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Plus, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import {
  createTemplateAction, deleteTemplateAction, setDefaultTemplateAction, setTemplateActiveAction,
} from "@/lib/actions/admin/finance-templates";

import { TEMPLATES_BASE } from "@/components/admin/finance/templates/template-paths";

/** A page of the template drawn small, like Zoho's gallery cards (the real HTML, scaled down, not clickable). */
const THUMB_CSS = "<style>html,body{overflow:hidden!important}body{background:#fff!important}.page{margin:0!important;box-shadow:none!important}</style>";

export function Thumb({ html, className }) {
  const doc = html ? html.replace("</head>", `${THUMB_CSS}</head>`) : "";
  return (
    <div className={cn("relative h-[340px] overflow-hidden bg-white", className)}>
      <iframe title="Template preview" srcDoc={doc} tabIndex={-1} aria-hidden sandbox=""
        className="pointer-events-none absolute left-0 top-0 h-[1046px] w-[794px] origin-top-left scale-[0.325] border-0" />
    </div>
  );
}

/** One template card: hover shows Edit and the gear menu (Set as Default, Clone, Mark as Inactive/Active, Delete). */
function Card({ t, html, canEdit, canDelete }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const run = (fn, done) => start(async () => {
    setMenu(false);
    const r = await fn();
    if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
    notify({ tone: "success", message: done });
    if (r.data?.id && done === "Template cloned.") router.push(`${TEMPLATES_BASE}/${r.data.id}`);
    else router.refresh();
  });
  return (
    <div className={cn("w-[258px]", pending && "opacity-60")}>
      <div className="group relative rounded border border-[#e4e4ec] bg-white hover:shadow-md">
        <Thumb html={html} className={!t.isActive ? "opacity-50" : ""} />
        {t.isDefault && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded bg-[#fff3d6] px-2 py-0.5 text-[11px] font-semibold uppercase text-[#a26a00]">
            <Star className="size-3 fill-[#f5a623] text-[#f5a623]" />Default
          </span>
        )}
        {!t.isActive && <span className="absolute bottom-2 left-2 rounded bg-[#ebeaf2] px-2 py-0.5 text-[11px] font-semibold uppercase text-[#6c718a]">Inactive</span>}
        {canEdit && (
          <div className={cn("absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-[#3c3d3a]/90 py-3 opacity-0 transition group-hover:opacity-100", menu && "opacity-100")}>
            <Button variant="primary" size="sm" onClick={() => router.push(`${TEMPLATES_BASE}/${t.id}`)}>Edit</Button>
            <div className="relative">
              <Button size="sm" onClick={() => setMenu((x) => !x)} aria-haspopup="menu">More <ChevronDown className="size-3.5" /></Button>
              {menu && (
                <div role="menu" className="absolute bottom-full left-0 z-30 mb-1 w-48 rounded-md border border-line bg-white py-1 text-sm shadow-lg">
                  {!t.isDefault && t.isActive && <button type="button" role="menuitem" className="block w-full px-4 py-2 text-left hover:bg-[#408dfb] hover:text-white" onClick={() => run(() => setDefaultTemplateAction(t.id), "Default template changed.")}>Set as Default</button>}
                  <button type="button" role="menuitem" className="block w-full px-4 py-2 text-left hover:bg-[#408dfb] hover:text-white" onClick={() => run(() => createTemplateAction({ from: t.id }), "Template cloned.")}>Clone</button>
                  {!t.isDefault && <button type="button" role="menuitem" className="block w-full px-4 py-2 text-left hover:bg-[#408dfb] hover:text-white" onClick={() => run(() => setTemplateActiveAction(t.id, !t.isActive), t.isActive ? "Marked as inactive." : "Marked as active.")}>{t.isActive ? "Mark as Inactive" : "Mark as Active"}</button>}
                  {!t.builtIn && !t.isDefault && canDelete && <button type="button" role="menuitem" className="block w-full px-4 py-2 text-left text-danger-ink hover:bg-[#d6475d] hover:text-white" onClick={() => { setMenu(false); setConfirm(true); }}>Delete</button>}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      <div className="mt-2 text-[14px] text-ink">{t.name}</div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title={`Delete ${t.name}?`} description="The template is removed. Documents already printed are not changed."
        confirmLabel="Delete" loading={pending} onConfirm={() => run(() => deleteTemplateAction(t.id), "Template deleted.")} />
    </div>
  );
}

/** "+ New": Zoho's gallery dialog, the layouts of this document type with their preview; then a name. */
function NewTemplateDialog({ open, onClose, type, gallery, galleryHtml }) {
  const router = useRouter();
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [layout, setLayout] = useState(gallery[0]?.layout ?? "");
  const [name, setName] = useState("");
  const create = () => start(async () => {
    const r = await createTemplateAction({ type, layout, name: name.trim() || undefined });
    if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
    router.push(`${TEMPLATES_BASE}/${r.data.id}`);
  });
  return (
    <Dialog open={open} onClose={onClose} title="Choose a template from the gallery" size="xl"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={pending} disabled={!layout} onClick={create}>Use this template</Button></>}>
      <div className="flex flex-wrap gap-4">
        {gallery.map((g, i) => (
          <button key={g.layout} type="button" onClick={() => setLayout(g.layout)}
            className={cn("w-[258px] rounded border-2 p-1 text-left", layout === g.layout ? "border-[#408dfb]" : "border-transparent hover:border-[#c9d7ee]")}>
            <Thumb html={galleryHtml[i] ?? ""} className="border border-[#e4e4ec]" />
            <div className="mt-2 px-1 text-[14px] font-medium text-ink">{g.name}</div>
            <div className="px-1 pb-1 text-[12px] text-ink-soft">{g.blurb}</div>
          </button>
        ))}
      </div>
      <label className="mt-4 block text-sm text-ink">Template Name
        <Input className="mt-1 max-w-sm" value={name} onChange={(e) => setName(e.target.value)} placeholder={gallery.find((g) => g.layout === layout)?.name} />
      </label>
    </Dialog>
  );
}

export function TemplateGallery({ type, templates, html, gallery, galleryHtml, canEdit, canDelete }) {
  const [open, setOpen] = useState(false);
  const allowNew = canEdit && gallery.length > 0;
  return (
    <>
      <div className="flex flex-wrap gap-6">
        {templates.map((t, i) => <Card key={t.id} t={t} html={html[i] ?? ""} canEdit={canEdit} canDelete={canDelete} />)}
        {allowNew && (
          <div className="flex h-[342px] w-[258px] flex-col justify-center rounded border border-dashed border-[#d6d6e0] px-4">
            <div className="text-[17px] text-ink">New Template</div>
            <p className="mt-2 text-[14px] leading-6 text-ink-soft">Click to add a template from our gallery. You can customize the template title, columns, and headers in line item table.</p>
            <div className="mt-3"><Button variant="primary" size="sm" onClick={() => setOpen(true)}><Plus className="size-4" />New</Button></div>
          </div>
        )}
      </div>
      {open && <NewTemplateDialog open onClose={() => setOpen(false)} type={type} gallery={gallery} galleryHtml={galleryHtml} />}
    </>
  );
}

export function NewTemplateButton(props) {
  const [open, setOpen] = useState(false);
  if (!props.gallery.length) return null;
  return (
    <>
      <Button variant="primary" size="sm" onClick={() => setOpen(true)}><Plus className="size-4" />New</Button>
      {open && <NewTemplateDialog open onClose={() => setOpen(false)} {...props} />}
    </>
  );
}
