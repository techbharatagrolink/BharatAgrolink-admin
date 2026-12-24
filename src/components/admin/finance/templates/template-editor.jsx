"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, FileText, LayoutPanelTop, ReceiptText, RefreshCw, Sigma, Table2, X, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { previewTemplateAction, saveTemplateAction } from "@/lib/actions/admin/finance-templates";
import { TEMPLATES_BASE } from "@/components/admin/finance/templates/template-gallery";

/*
 * Zoho's "Edit Template" screen: the tabs on the far left (General, Header & Footer, Transaction Details, Table,
 * Total, Other Details), their sections in the middle, and the preview on the right. Refresh Preview (and a
 * pause after each change) prints the sample with the unsaved settings; Save stores them.
 */

const ALL = ["items", "payment", "statement", "journal"];
const ITEMS = ["items"];
const PAY = ["payment"];

// f(group, key, type, label, extra): one field of the settings.
const f = (g, k, type, label, extra = {}) => ({ g, k, type, label, kinds: ALL, ...extra });

const TABS = [
  {
    key: "general", label: "General", icon: FileText, sections: [
      { title: "Template Properties", fields: [
        { type: "name", label: "Template Name", kinds: ALL },
        f("general", "paperSize", "radio", "Paper Size", { options: ["A5", "A4", "Letter"] }),
        f("general", "orientation", "radio", "Orientation", { options: [["portrait", "Portrait"], ["landscape", "Landscape"]] }),
        { type: "margins", label: "Margins (in inches)", kinds: ALL },
      ] },
      { title: "Font", fields: [
        f("general", "font", "select", "PDF Font", { options: ["Arial", "Helvetica", "Verdana", "Georgia", "Times New Roman", "Courier New"] }),
        f("general", "fontSize", "number", "Font Size (pt)", { step: 0.5 }),
        f("general", "textColor", "color", "Font Color"),
        f("general", "labelColor", "color", "Label Color"),
      ] },
      { title: "Background", fields: [f("general", "background", "color", "Background Color")] },
    ],
  },
  {
    key: "header", label: "Header & Footer", icon: LayoutPanelTop, sections: [
      { title: "Header", fields: [
        f("header", "headerBg", "color", "Background Color"),
        f("header", "title", "text", "Document Title"),
        f("header", "titleColor", "color", "Title Color"),
        f("header", "titleSize", "number", "Title Font Size (pt)"),
      ] },
      { title: "Footer", fields: [f("header", "footerText", "textarea", "Footer Text")] },
    ],
  },
  {
    key: "transaction", label: "Transaction Details", icon: ReceiptText, sections: [
      { title: "Organization Details", fields: [
        f("header", "showLogo", "check", "Show Organization Logo"),
        f("header", "logoSize", "range", "Resize Logo", { min: 30, max: 200, show: "showLogo" }),
        f("header", "showOrgName", "check", "Show Organization Name"),
        f("header", "orgNameColor", "color", "Color", { show: "showOrgName" }),
        f("header", "orgNameSize", "number", "Font Size (pt)", { show: "showOrgName" }),
        f("header", "showOrgAddress", "check", "Show Organization Address"),
      ] },
      { title: "Customer Details", fields: [
        f("customer", "billToLabel", "text", "Bill To Label", { kinds: ["items", "statement"] }),
        f("customer", "showShipTo", "check", "Show Ship To", { kinds: ITEMS }),
        f("customer", "shipToLabel", "text", "Ship To Label", { kinds: ITEMS, show: "showShipTo" }),
        f("customer", "showGstin", "check", "Show GSTIN"),
      ] },
      { title: "Document Details", fields: [
        f("document", "numberLabel", "text", "Number Label", { kinds: ["items", "payment", "journal"] }),
        f("document", "dateLabel", "text", "Date Label", { kinds: ["items", "payment", "journal"] }),
        f("document", "showDueDate", "check", "Show Due Date", { kinds: ITEMS }),
        f("document", "dueDateLabel", "text", "Due Date Label", { kinds: ITEMS, show: "showDueDate" }),
        f("document", "showTerms", "check", "Show Terms", { kinds: ITEMS }),
        f("document", "termsLabel", "text", "Terms Label", { kinds: ITEMS, show: "showTerms" }),
        f("document", "referenceLabel", "text", "Reference Label", { kinds: ["items", "payment", "journal"] }),
        f("document", "showPlaceOfSupply", "check", "Show Place Of Supply", { kinds: ["items", "payment"] }),
        f("document", "placeOfSupplyLabel", "text", "Place Of Supply Label", { kinds: ["items", "payment"], show: "showPlaceOfSupply" }),
        f("document", "modeLabel", "text", "Payment Mode Label", { kinds: PAY }),
        f("document", "paidThroughLabel", "text", "Paid Through Label", { kinds: PAY }),
      ] },
    ],
  },
  {
    key: "table", label: "Table", icon: Table2, kinds: ["items", "statement", "journal"], sections: [
      { title: "Table Properties", fields: [
        f("table", "headerBg", "color", "Table Header Background"),
        f("table", "headerColor", "color", "Table Header Font Color"),
        f("table", "borderColor", "color", "Border Color"),
      ] },
      { title: "Columns", kinds: ITEMS, fields: [
        { type: "column", label: "Line Item Number", show: "showLine", lbl: "lineLabel", kinds: ITEMS },
        { type: "column", label: "Item", show: "showItem", lbl: "itemLabel", kinds: ITEMS },
        { type: "column", label: "Description", show: "showDescription", kinds: ITEMS },
        { type: "column", label: "HSN Code", show: "showHsn", lbl: "hsnLabel", kinds: ITEMS },
        { type: "column", label: "Quantity", show: "showQty", lbl: "qtyLabel", kinds: ITEMS },
        { type: "column", label: "Rate", show: "showRate", lbl: "rateLabel", kinds: ITEMS },
        { type: "column", label: "Tax (%)", show: "showTax", lbl: "taxPctLabel", kinds: ITEMS },
        { type: "column", label: "Tax Amount", show: "showTax", lbl: "taxAmtLabel", kinds: ITEMS },
        { type: "column", label: "Discount", show: "showDiscount", lbl: "discountLabel", kinds: ITEMS },
        { type: "column", label: "Amount", show: "showAmount", lbl: "amountLabel", kinds: ITEMS },
      ] },
    ],
  },
  {
    key: "total", label: "Total", icon: Sigma, sections: [
      { title: "Total Section", fields: [
        f("total", "show", "check", "Show Total Section", { kinds: ITEMS }),
        f("total", "subTotalLabel", "text", "Sub Total", { kinds: ITEMS, show: "show" }),
        f("total", "showTaxDetails", "check", "Show Tax Details", { kinds: ITEMS, show: "show" }),
        f("total", "totalLabel", "text", "Total", { kinds: ["items", "journal"] }),
        f("total", "currencyBefore", "radio", "Currency Symbol", { options: [[true, "Before amount"], [false, "After amount"]] }),
        f("total", "showPaymentDetails", "check", "Show Payment Details", { kinds: ITEMS, show: "show" }),
        f("total", "paymentMadeLabel", "text", "Payment Made", { kinds: ITEMS, show: "showPaymentDetails" }),
        f("total", "balanceDueLabel", "text", "Balance Due", { kinds: ["items", "statement"] }),
        f("total", "showAmountWords", "check", "Show Total In Words", { kinds: ["items", "payment"] }),
        f("total", "amountWordsLabel", "text", "Total In Words Label", { kinds: ["items", "payment"], show: "showAmountWords" }),
        f("total", "amountBoxLabel", "text", "Amount Box Label", { kinds: PAY }),
        f("total", "amountBoxColor", "color", "Amount Box Color", { kinds: PAY }),
      ] },
    ],
  },
  {
    key: "other", label: "Other Details", icon: ListChecks, sections: [
      { title: "Document Summary", fields: [
        f("other", "showNotes", "check", "Show Notes", { kinds: ["items", "payment", "journal"] }),
        f("other", "notesLabel", "text", "Notes Label", { kinds: ["items", "payment", "journal"], show: "showNotes" }),
        f("other", "showBankDetails", "check", "Show Bank Details", { kinds: ITEMS }),
        f("other", "bankDetails", "textarea", "Bank Details", { kinds: ITEMS, show: "showBankDetails" }),
        f("other", "showTermsText", "check", "Terms & Conditions", { kinds: ITEMS }),
        f("other", "termsTextLabel", "text", "Label", { kinds: ITEMS, show: "showTermsText" }),
        f("other", "termsText", "textarea", "Terms & Conditions Text", { kinds: ITEMS, show: "showTermsText" }),
        f("other", "partyLabel", "text", "Party Label", { kinds: PAY }),
        f("other", "againstLabel", "text", "Paid Documents Title", { kinds: PAY }),
      ] },
      { title: "Signature", fields: [
        f("other", "showSignature", "check", "Signature"),
        f("other", "signatureLabel", "text", "Label", { show: "showSignature" }),
        f("other", "signatureName", "text", "Signature Name", { kinds: ["items", "journal"], show: "showSignature" }),
      ] },
    ],
  },
];

const label = "mb-1 block text-[13px] text-ink-soft";

function ColorField({ value, onChange }) {
  return (
    <div className="flex items-center gap-2">
      <Input value={value} onChange={(e) => onChange(e.target.value)} className="w-28 font-mono text-xs" maxLength={7} />
      <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value)}
        className="h-8 w-9 cursor-pointer rounded border border-line bg-white p-0.5" aria-label="Pick a color" />
    </div>
  );
}

function Section({ title, children }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="border-b border-[#ebeaf2]">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between px-4 py-3.5 text-left text-[15px] font-medium text-ink">
        {title}<ChevronDown className={cn("size-4 text-[#408dfb] transition", !open && "-rotate-90")} />
      </button>
      {open && <div className="space-y-4 px-4 pb-5">{children}</div>}
    </div>
  );
}

export function TemplateEditor({ template, kind, typeLabel, initialHtml }) {
  const router = useRouter();
  const { notify } = useToast();
  const [name, setName] = useState(template.name);
  const [s, setS] = useState(template.settings);
  const [tab, setTab] = useState("general");
  const [html, setHtml] = useState(initialHtml);
  const [refreshing, startRefresh] = useTransition();
  const [saving, startSave] = useTransition();
  const [dirty, setDirty] = useState(false);
  const first = useRef(true);

  const set = (g, k) => (v) => { setS((x) => ({ ...x, [g]: { ...x[g], [k]: v } })); setDirty(true); };
  const refresh = (settings = s) => startRefresh(async () => {
    const r = await previewTemplateAction({ id: template.id, settings });
    if (r.ok) setHtml(r.html); else notify({ tone: "error", message: r.message });
  });
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    const timer = setTimeout(() => refresh(s), 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s]);

  const save = () => startSave(async () => {
    if (!name.trim()) { notify({ tone: "error", message: "Enter the template name." }); return; }
    const r = await saveTemplateAction(template.id, { name: name.trim(), settings: s });
    if (!r.ok) { notify({ tone: "error", message: r.message }); return; }
    setDirty(false);
    notify({ tone: "success", message: "Template saved." });
    router.push(`${TEMPLATES_BASE}?type=${template.type}`);
    router.refresh();
  });
  const close = () => {
    if (dirty && !window.confirm("Leave without saving your changes?")) return;
    router.push(`${TEMPLATES_BASE}?type=${template.type}`);
  };

  const visible = (x) => (x.kinds ?? ALL).includes(kind) && (!x.show || s[x.g ?? "table"]?.[x.show] !== false || x.type === "column");
  const tabs = TABS.filter((t) => (t.kinds ?? ALL).includes(kind));
  const active = tabs.find((t) => t.key === tab) ?? tabs[0];

  const field = (x, i) => {
    if (!visible(x)) return null;
    if (x.type === "name") return <div key={i}><span className={cn(label, "text-[#d6475d]")}>Template Name*</span><Input value={name} onChange={(e) => { setName(e.target.value); setDirty(true); }} /></div>;
    if (x.type === "margins") {
      return (
        <div key={i}><span className={label}>{x.label}</span>
          <div className="grid grid-cols-4 gap-2">
            {[["marginTop", "Top"], ["marginBottom", "Bottom"], ["marginLeft", "Left"], ["marginRight", "Right"]].map(([k, l]) => (
              <label key={k} className="text-[12px] text-ink-soft">{l}
                <Input type="number" step="0.05" min="0" max="3" className="mt-1 text-right" value={s.general[k]} onChange={(e) => set("general", k)(Number(e.target.value))} />
              </label>
            ))}
          </div>
        </div>
      );
    }
    if (x.type === "column") {
      return (
        <div key={i} className="grid grid-cols-[22px_1fr_1fr] items-center gap-2">
          <input type="checkbox" checked={!!s.table[x.show]} onChange={(e) => set("table", x.show)(e.target.checked)} className="size-4 accent-[#408dfb]" aria-label={`Show ${x.label}`} />
          <span className="text-[13px] text-ink">{x.label}</span>
          {x.lbl ? <Input value={s.table[x.lbl]} onChange={(e) => set("table", x.lbl)(e.target.value)} disabled={!s.table[x.show]} aria-label={`${x.label} label`} /> : <span />}
        </div>
      );
    }
    const v = s[x.g][x.k];
    const on = set(x.g, x.k);
    if (x.type === "check") {
      return <label key={i} className="flex items-center gap-2 text-[13.5px] text-ink"><input type="checkbox" checked={!!v} onChange={(e) => on(e.target.checked)} className="size-4 accent-[#408dfb]" />{x.label}</label>;
    }
    if (x.type === "radio") {
      return (
        <div key={i}><span className={label}>{x.label}</span>
          <div className="flex flex-wrap gap-4">
            {x.options.map((o) => {
              const [val, text] = Array.isArray(o) ? o : [o, o];
              return <label key={String(val)} className="flex items-center gap-1.5 text-[13.5px] text-ink"><input type="radio" checked={v === val} onChange={() => on(val)} className="accent-[#408dfb]" />{text}</label>;
            })}
          </div>
        </div>
      );
    }
    if (x.type === "select") {
      return (
        <div key={i}><span className={label}>{x.label}</span>
          <select value={v} onChange={(e) => on(e.target.value)} className="h-9 w-full rounded-md border border-line bg-white px-2 text-sm">
            {x.options.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
      );
    }
    if (x.type === "color") return <div key={i}><span className={label}>{x.label}</span><ColorField value={v} onChange={on} /></div>;
    if (x.type === "number") return <div key={i}><span className={label}>{x.label}</span><Input type="number" step={x.step ?? 1} className="w-28" value={v} onChange={(e) => on(Number(e.target.value))} /></div>;
    if (x.type === "range") return <div key={i}><span className={label}>{x.label} ({v}%)</span><input type="range" min={x.min} max={x.max} value={v} onChange={(e) => on(Number(e.target.value))} className="w-full accent-[#408dfb]" /></div>;
    if (x.type === "textarea") return <div key={i}><span className={label}>{x.label}</span><Textarea rows={3} value={v} onChange={(e) => on(e.target.value)} /></div>;
    return <div key={i}><span className={label}>{x.label}</span><Input value={v} onChange={(e) => on(e.target.value)} /></div>;
  };

  return (
    <div className="-mx-3 -mt-5 flex h-[calc(100vh-4rem)] flex-col bg-white sm:-mx-5 lg:-mx-6">
      <div className="flex items-center justify-between border-b border-[#ebeaf2] px-4 py-2.5">
        <div><h1 className="text-[18px] font-medium text-ink">Edit Template</h1><div className="text-[12px] text-ink-soft">{typeLabel} · {template.name}</div></div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => refresh()} loading={refreshing}><RefreshCw className="size-3.5" />Refresh Preview</Button>
          <Button variant="primary" size="sm" onClick={save} loading={saving}>Save</Button>
          <button type="button" onClick={close} title="Close" className="ml-1 text-[#d6475d]"><X className="size-5" /></button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1">
        <nav className="w-[72px] shrink-0 border-r border-[#ebeaf2] bg-[#f9f9fb] py-2">
          {tabs.map((t) => (
            <button key={t.key} type="button" onClick={() => setTab(t.key)}
              className={cn("mx-1.5 mb-1 flex w-[60px] flex-col items-center gap-1 rounded-md px-1 py-2 text-center text-[10.5px] leading-tight",
                active.key === t.key ? "bg-[#408dfb] text-white" : "text-ink-soft hover:bg-[#eef1f8]")}>
              <t.icon className="size-4" />{t.label}
            </button>
          ))}
        </nav>
        <div className="w-[310px] shrink-0 overflow-y-auto border-r border-[#ebeaf2]">
          {active.sections.filter((sec) => (sec.kinds ?? ALL).includes(kind)).map((sec) => (
            <Section key={sec.title} title={sec.title}>{sec.fields.map(field)}</Section>
          ))}
        </div>
        <div className={cn("min-w-0 flex-1 bg-[#eef0f4]", refreshing && "opacity-70")}>
          <iframe title="Template preview" srcDoc={html} sandbox="" className="size-full border-0" />
        </div>
      </div>
    </div>
  );
}
