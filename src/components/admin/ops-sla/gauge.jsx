import { cn } from "@/lib/utils";

/*
 * Semicircle gauge 0-100%. Bands: red below the safe limit (KRI), amber up to the target, green from the
 * target (reversed when lower is better, e.g. RTO %). The thick arc is the actual value, the tick the target.
 */

const R = 50;
const CX = 60;
const CY = 58;
const clamp = (v) => Math.max(0, Math.min(100, Number(v) || 0));
const point = (v) => {
  const t = Math.PI * (1 - clamp(v) / 100);
  return [CX + R * Math.cos(t), CY - R * Math.sin(t)];
};
const arc = (a, b) => {
  const [x1, y1] = point(a);
  const [x2, y2] = point(b);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
};

export const STATUS_COLOR = {
  Good: "var(--success-ink)",
  Warning: "var(--warning-ink)",
  Critical: "var(--danger-ink)",
  "No data": "var(--color-line-strong, #cbd5e1)",
  "Small sample": "var(--ink-soft, #475569)",
};

export function Gauge({ value, target, kri, lowerIsBetter = false, status = "No data", size = "md", label, sub, className }) {
  const bands = lowerIsBetter
    ? [
        [0, target, STATUS_COLOR.Good],
        [target, kri, STATUS_COLOR.Warning],
        [kri, 100, STATUS_COLOR.Critical],
      ]
    : [
        [0, kri, STATUS_COLOR.Critical],
        [kri, target, STATUS_COLOR.Warning],
        [target, 100, STATUS_COLOR.Good],
      ];
  const has = value != null && Number.isFinite(Number(value));
  const [tx1, ty1] = (() => {
    const t = Math.PI * (1 - clamp(target) / 100);
    return [CX + (R - 9) * Math.cos(t), CY - (R - 9) * Math.sin(t)];
  })();
  const [tx2, ty2] = (() => {
    const t = Math.PI * (1 - clamp(target) / 100);
    return [CX + (R + 9) * Math.cos(t), CY - (R + 9) * Math.sin(t)];
  })();
  return (
    <div className={cn("relative mx-auto", size === "lg" ? "w-48" : "w-36", className)}>
      <svg viewBox="0 0 120 66" className="w-full" role="img" aria-label={`${label ?? "Value"} ${has ? `${value}%` : "no data"}, target ${target}%`}>
        <path d={arc(0, 100)} fill="none" stroke="var(--color-line, #e5e7eb)" strokeWidth="10" strokeLinecap="round" />
        {bands.map(([a, b, c]) =>
          b > a ? <path key={`${a}-${b}`} d={arc(a, b)} fill="none" stroke={c} strokeOpacity="0.22" strokeWidth="10" /> : null,
        )}
        {has && clamp(value) > 0 ? <path d={arc(0, Math.max(clamp(value), 0.8))} fill="none" stroke={STATUS_COLOR[status] ?? STATUS_COLOR["No data"]} strokeWidth="10" strokeLinecap="round" /> : null}
        <line x1={tx1} y1={ty1} x2={tx2} y2={ty2} stroke="var(--ink, #111827)" strokeWidth="1.6" />
      </svg>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 text-center">
        <div className={cn("font-bold tabular tracking-tight", size === "lg" ? "text-3xl" : "text-xl")} style={{ color: has ? STATUS_COLOR[status] : undefined }}>
          {has ? `${Number(value).toFixed(Number(value) % 1 ? 1 : 0)}%` : <span className="text-base font-medium text-ink-muted">No data</span>}
        </div>
        {sub ? <div className="text-[11px] text-ink-muted">{sub}</div> : null}
      </div>
    </div>
  );
}

/** Tiny daily trend line (0-100%); days without data are gaps. */
export function Sparkline({ points = [], target, className }) {
  const W = 112;
  const Hh = 26;
  const n = points.length;
  if (!n || points.every((p) => p.pct == null)) return <div className={cn("h-[26px]", className)} />;
  const x = (i) => (n === 1 ? W / 2 : (i / (n - 1)) * W);
  const y = (v) => Hh - 2 - (clamp(v) / 100) * (Hh - 4);
  const segments = [];
  let cur = [];
  points.forEach((p, i) => {
    if (p.pct == null) {
      if (cur.length) segments.push(cur);
      cur = [];
    } else cur.push(`${x(i).toFixed(1)},${y(p.pct).toFixed(1)}`);
  });
  if (cur.length) segments.push(cur);
  const title = points.map((p) => `${p.date}: ${p.pct == null ? "—" : `${p.pct}% (${p.total})`}`).join("\n");
  return (
    <svg viewBox={`0 0 ${W} ${Hh}`} className={cn("h-[26px] w-[112px]", className)} aria-hidden>
      <title>{title}</title>
      {target != null ? <line x1="0" x2={W} y1={y(target)} y2={y(target)} stroke="var(--color-line-strong, #cbd5e1)" strokeDasharray="2 2" strokeWidth="1" /> : null}
      {segments.map((s, i) =>
        s.length === 1 ? (
          <circle key={i} cx={s[0].split(",")[0]} cy={s[0].split(",")[1]} r="1.6" fill="var(--brand-600)" />
        ) : (
          <polyline key={i} points={s.join(" ")} fill="none" stroke="var(--brand-600)" strokeWidth="1.6" strokeLinejoin="round" />
        ),
      )}
    </svg>
  );
}

/*
 * Bullet bar (Stephen Few): shaded zones red / amber / green from the safe limit and target, the actual
 * value as a solid bar, the target as a tick. Lower-is-better KPIs (RTO %) use a scale fitted to their range.
 */
export function Bullet({ value, target, kri, lowerIsBetter = false, status = "No data", className }) {
  const max = lowerIsBetter ? Math.min(100, Math.max(kri * 2, (Number(value) || 0) * 1.15, 20)) : 100;
  const pos = (v) => `${(Math.max(0, Math.min(max, Number(v) || 0)) / max) * 100}%`;
  const zones = lowerIsBetter
    ? [
        [0, target, "#f1f5f9"],
        [target, kri, "#e2e8f0"],
        [kri, max, "#cbd5e1"],
      ]
    : [
        [0, kri, "#cbd5e1"],
        [kri, target, "#e2e8f0"],
        [target, 100, "#f1f5f9"],
      ];
  const has = value != null && Number.isFinite(Number(value));
  return (
    <div className={cn("relative h-3 w-full overflow-hidden rounded-full", className)} aria-hidden>
      {zones.map(([a, b, c]) => (b > a ? <span key={`${a}-${b}`} className="absolute inset-y-0" style={{ left: pos(a), width: `calc(${pos(b)} - ${pos(a)})`, background: c }} /> : null))}
      {has ? <span className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full" style={{ width: pos(value), background: STATUS_COLOR[status] }} /> : null}
      {/* KRI (safe limit): dashed red tick; target: solid black tick. */}
      {kri != null && kri !== target ? <span className="absolute inset-y-0 -translate-x-1/2 border-l-2 border-dashed border-[var(--danger-ink)]" style={{ left: pos(kri) }} title={`Safe limit (KRI) ${kri}%`} /> : null}
      <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ink" style={{ left: pos(target) }} title={`Target (KPI) ${target}%`} />
    </div>
  );
}
