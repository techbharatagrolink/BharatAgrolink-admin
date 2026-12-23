import { Fragment } from "react";
import { Bug, Gauge, Globe, Layers, Paintbrush, Sparkles, Smartphone, Store, Wrench, Cog } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/* Shared bits of Marketplace, App & Seller Updates: labels, badges, dates and a small markdown renderer. */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dayLabel = (ymd) => {
  if (!ymd) return "";
  const [y, m, d] = String(ymd).slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
/** "2026-12-14 16:21:17" -> "14 Dec 2026, 4:21 pm" */
export const dateTimeLabel = (value) => {
  const s = String(value ?? "");
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return s;
  const [h, min] = s.slice(11, 16).split(":").map(Number);
  if (Number.isNaN(h)) return dayLabel(s);
  return `${dayLabel(s)}, ${h % 12 || 12}:${String(min).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

export const PLATFORM = {
  website: { label: "Website", icon: Globe, tone: "info" },
  app: { label: "Mobile app", icon: Smartphone, tone: "brand" },
  seller: { label: "Seller panel", icon: Store, tone: "warning" },
  multi: { label: "Several platforms", icon: Layers, tone: "neutral" },
};

export const TYPE = {
  feature: { label: "New feature", icon: Sparkles, tone: "success" },
  fix: { label: "Fix", icon: Bug, tone: "danger" },
  improvement: { label: "Improvement", icon: Wrench, tone: "info" },
  design: { label: "Design", icon: Paintbrush, tone: "brand" },
  performance: { label: "Speed", icon: Gauge, tone: "neutral" },
  internal: { label: "Internal", icon: Cog, tone: "neutral" },
};

export function PlatformBadge({ platform, version }) {
  const p = PLATFORM[platform] ?? PLATFORM.website;
  const Icon = p.icon;
  return (
    <Badge tone={p.tone}>
      <Icon className="size-3" aria-hidden />
      {p.label}
      {version ? <span className="font-normal opacity-80">v{version}</span> : null}
    </Badge>
  );
}

export function TypeBadge({ type }) {
  const t = TYPE[type] ?? TYPE.improvement;
  const Icon = t.icon;
  return (
    <Badge tone={t.tone}>
      <Icon className="size-3" aria-hidden />
      {t.label}
    </Badge>
  );
}

export const commitUrl = (repo, sha) => `https://github.com/techbharatagrolink/${repo}/commit/${sha}`;

/* ---------- markdown (headings, bullets, numbered steps, **bold**) rendered as React elements, no HTML ---------- */

function inline(text) {
  return String(text)
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) => (/^\*\*[^*]+\*\*$/.test(part) ? <strong key={i} className="font-semibold text-ink">{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>));
}

export function Markdown({ text }) {
  const blocks = [];
  let list = null;
  const flush = () => {
    if (list) blocks.push(list);
    list = null;
  };
  for (const raw of String(text ?? "").split(/\r?\n/)) {
    const line = raw.trimEnd();
    let m;
    if (!line.trim()) {
      flush();
    } else if ((m = /^(#{1,4})\s+(.*)$/.exec(line))) {
      flush();
      blocks.push({ kind: m[1].length <= 2 ? "h2" : "h3", text: m[2] });
    } else if ((m = /^\s*[-*•]\s+(.*)$/.exec(line))) {
      if (list?.kind !== "ul") flush(), (list = { kind: "ul", items: [] });
      list.items.push(m[1]);
    } else if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(line))) {
      if (list?.kind !== "ol") flush(), (list = { kind: "ol", items: [] });
      list.items.push(m[1]);
    } else if (list && /^\s{2,}/.test(raw)) {
      list.items[list.items.length - 1] += ` ${line.trim()}`;
    } else {
      flush();
      const last = blocks[blocks.length - 1];
      if (last?.kind === "p") last.text += ` ${line.trim()}`;
      else blocks.push({ kind: "p", text: line.trim() });
    }
  }
  flush();
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-ink-soft">
      {blocks.map((b, i) => {
        if (b.kind === "h2") return <h2 key={i} className="border-b border-line pt-4 pb-1.5 text-[17px] font-semibold text-ink first:pt-0">{inline(b.text)}</h2>;
        if (b.kind === "h3") return <h3 key={i} className="pt-2 text-[15px] font-semibold text-ink">{inline(b.text)}</h3>;
        if (b.kind === "ul") return <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-ink-muted">{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ul>;
        if (b.kind === "ol") return <ol key={i} className="list-decimal space-y-1.5 pl-5 marker:font-semibold marker:text-ink-muted">{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ol>;
        return <p key={i}>{inline(b.text)}</p>;
      })}
    </div>
  );
}
