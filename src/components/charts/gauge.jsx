import { cn } from "@/lib/utils";

/**
 * Semicircle gauge with coloured zones and a needle (like a credit-score meter). Pure SVG, works on the server.
 *   value, min, max     the reading and the scale
 *   zones               [{ to, color }] from min upwards; the last one should reach max
 *   display             the text under the needle (defaults to the value)
 *   label / caption     a title above and a line under the number (e.g. the band)
 */
export function Gauge({ value, min = 0, max = 100, zones, display, label, caption, captionClassName, size = 220, className }) {
  const cx = 100;
  const cy = 100;
  const r = 78;
  const known = typeof value === "number" && Number.isFinite(value);
  const t = (v) => Math.max(0, Math.min(1, (v - min) / (max - min)));
  const point = (frac, radius = r) => {
    const a = Math.PI * (1 - frac);
    return [cx + radius * Math.cos(a), cy - radius * Math.sin(a)];
  };
  const arc = (from, to) => {
    const [x1, y1] = point(from);
    const [x2, y2] = point(to);
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };
  // Zones as fractions of the scale, with a hair of space between them.
  const parts = zones.map((z, i) => ({ from: i ? t(zones[i - 1].to) : 0, to: t(z.to), color: z.color }));
  const gap = 0.006;
  const needle = known ? point(t(value), r - 22) : null;

  return (
    <figure className={cn("m-0 flex flex-col items-center", className)}>
      {label && <figcaption className="mb-1 text-center text-sm font-semibold text-ink">{label}</figcaption>}
      <svg viewBox="0 0 200 134" width={size} className="h-auto max-w-full" role="img" aria-label={`${label ?? "Gauge"}: ${known ? (display ?? value) : "not available"} on a scale of ${min} to ${max}`}>
        {parts.map((p, i) => (
          <path key={i} d={arc(p.from + (i ? gap : 0), p.to - (i < parts.length - 1 ? gap : 0))} fill="none" stroke={p.color} strokeWidth="15" strokeLinecap="butt" />
        ))}
        {/* hub */}
        <path d={`M ${cx - 26} ${cy} A 26 26 0 0 1 ${cx + 26} ${cy} Z`} fill="var(--neutral-bg, #eee)" />
        {needle && (
          <>
            <line x1={cx} y1={cy} x2={needle[0].toFixed(2)} y2={needle[1].toFixed(2)} stroke="var(--ink, #1f2937)" strokeWidth="5" strokeLinecap="round" />
            <circle cx={cx} cy={cy} r="4.5" fill="var(--ink, #1f2937)" />
          </>
        )}
        <text x={point(0)[0]} y={cy + 14} textAnchor="middle" fontSize="9" fill="var(--ink-muted, #9ca3af)">{min}</text>
        <text x={point(1)[0]} y={cy + 14} textAnchor="middle" fontSize="9" fill="var(--ink-muted, #9ca3af)">{max}</text>
        <text x={cx} y={cy + 30} textAnchor="middle" fontSize="23" fontWeight="800" fill="var(--ink, #111827)">{known ? (display ?? value) : "—"}</text>
      </svg>
      {caption && <p className={cn("mt-0.5 text-center text-xs font-medium", captionClassName)}>{caption}</p>}
    </figure>
  );
}

/** Zones for a "higher is better" 300-900 score, matching the meter look (red → orange → yellow → light green → green). */
export const SCORE_ZONES = [
  { to: 550, color: "#E4572E" },
  { to: 650, color: "#F28C28" },
  { to: 700, color: "#F6C744" },
  { to: 750, color: "#A3D16E" },
  { to: 900, color: "#1E9E4A" },
];

/** Zones for a 0-100% risk (lower is better): green → light green → yellow → orange → red. */
export const RISK_ZONES = [
  { to: 20, color: "#1E9E4A" },
  { to: 35, color: "#A3D16E" },
  { to: 50, color: "#F6C744" },
  { to: 70, color: "#F28C28" },
  { to: 100, color: "#E4572E" },
];
