"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  CloudSun,
  Droplets,
  ExternalLink,
  FlaskConical,
  History,
  Info,
  Layers,
  Leaf,
  MapPin,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  Sprout,
  Thermometer,
  UserRound,
  Wind,
} from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/page";
import { Gauge, RISK_ZONES, SCORE_ZONES } from "@/components/charts/gauge";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { leadProfileAction } from "@/lib/actions/admin/crm-sheet";
import { LeadEditButton } from "@/components/admin/crm/lead-edit-modal";

/*
 * CRM Lead Sheet > customer profile modal (task #122). Data: GET /admin/crm/leads/{id}/profile (API lead-profile.js).
 * Every value shows where it came from; nothing recorded = "Not Available", only possible = "Not Verified".
 * Pincode soil / pH / wind / climate are area estimates for the PIN, never shown as the farmer's own field data.
 */

const NA = "Not Available";
const RISK = {
  risky: { tone: "danger", icon: ShieldAlert },
  watch: { tone: "warning", icon: ShieldQuestion },
  safe: { tone: "success", icon: ShieldCheck },
  new: { tone: "neutral", icon: ShieldQuestion },
};
const SOURCE_TONE = {
  meta_ads: "info",
  google_ads: "warning",
  organic: "success",
  direct: "brand",
  referral: "brand",
  other: "neutral",
  unknown: "neutral",
};

const LEAD_LINK = /^\/admin\/crm\/leads\/(\d+)\/?$/;

/**
 * Put once on the lead sheet. A plain click on a lead (any link to /admin/crm/leads/<id> on the page) stays on the
 * sheet and shows that lead's timeline in the right panel: the URL gets ?lead=<id> (shallow, the list is not
 * reloaded), so filters, page and scroll stay. The panel's "Profile" button opens this profile modal (?profile=<id>);
 * Close / Esc / browser Back return to the sheet. Ctrl / middle click and "Open lead page" still open the full
 * Lead Details page.
 */
export function LeadProfileLauncher() {
  const searchParams = useSearchParams();
  const profileId = searchParams.get("profile");
  const pushed = useRef(false);
  const [state, setState] = useState({ id: null, data: null, error: null });
  const [version, setVersion] = useState(0);  // bumped after "Edit lead" saves, to reload the profile

  useEffect(() => {
    const onClick = (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !link ||
        link.dataset.fullPage !== undefined ||
        link.target === "_blank"
      )
        return;
      const url = new URL(link.href, window.location.href);
      const match =
        url.origin === window.location.origin
          ? LEAD_LINK.exec(url.pathname)
          : null;
      if (!match) return;
      event.preventDefault();
      event.stopPropagation();
      const params = new URLSearchParams(window.location.search);
      params.set("lead", match[1]);
      window.history.pushState(
        null,
        "",
        `${window.location.pathname}?${params}`,
      );
    };
    // capture phase: runs before the table's Next <Link> handler, which then sees defaultPrevented
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (!profileId) return;
    let live = true;
    leadProfileAction(profileId).then(
      (res) =>
        live &&
        setState({
          id: profileId,
          data: res.ok ? res.data : null,
          error: res.ok ? null : res.message || "Could not load the profile.",
        }),
      (err) =>
        live &&
        setState({
          id: profileId,
          data: null,
          error: err?.message || "Could not load the profile.",
        }),
    );
    return () => {
      live = false;
    };
  }, [profileId, version]);

  const close = () => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
      return;
    }
    const params = new URLSearchParams(window.location.search);
    params.delete("profile");
    const qs = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${qs ? `?${qs}` : ""}`,
    );
  };

  if (!profileId) return null;
  const ready = state.id === profileId;
  return (
    <Dialog
      open
      onClose={close}
      size="2xl"
      title="Customer profile"
      description={`Lead ${profileId}`}
      footer={
        <>
          <LeadEditButton leadId={profileId} onSaved={() => setVersion((v) => v + 1)} />
          <a
            data-full-page
            href={`/admin/crm/leads/${encodeURIComponent(profileId)}`}
            className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 text-sm font-medium text-brand-700 hover:bg-surface-muted"
          >
            <ExternalLink className="size-4 shrink-0" aria-hidden />
            {/* shorter on phones so the three buttons fit one line */}
            <span className="sm:hidden">Lead page</span>
            <span className="max-sm:hidden">Open lead page</span>
          </a>
          <button
            type="button"
            onClick={close}
            className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
          >
            Close
          </button>
        </>
      }
    >
      {!ready ? (
        <ProfileSkeleton />
      ) : state.error ? (
        <ProfileError
          title="Could not load the profile"
          message={state.error}
        />
      ) : (
        <ProfileBody data={state.data} />
      )}
    </Dialog>
  );
}

export function ProfileSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading customer profile…</span>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="animate-pulse rounded-xl border border-line p-4"
        >
          <div className="h-4 w-40 rounded bg-surface-muted" />
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((j) => (
              <div key={j} className="h-9 rounded bg-surface-muted" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ProfileError({ title, message }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-danger-bg bg-danger-bg/40 p-4 text-sm"
    >
      <AlertTriangle
        className="mt-0.5 size-5 shrink-0 text-danger-ink"
        aria-hidden
      />
      <div>
        <p className="font-semibold text-ink">{title}</p>
        <p className="mt-1 text-ink-soft">{message}</p>
      </div>
    </div>
  );
}

/* ----------------------------- building blocks ----------------------------- */

function Section({ icon: Icon, title, hint, children }) {
  return (
    <section className="rounded-xl border border-line p-3 sm:p-4">
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
          {Icon && <Icon className="size-4 text-brand-600" aria-hidden />}
          {title}
        </h3>
        {hint && <p className="text-xs text-ink-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value }) {
  return (
    <div className="min-w-0 rounded-lg bg-surface-muted/60 px-3 py-2">
      <p className="text-micro font-medium uppercase tracking-wide text-ink-muted">
        {label}
      </p>
      <p className="mt-0.5 truncate text-sm font-semibold text-ink tabular">
        {value ?? NA}
      </p>
    </div>
  );
}

/** Collapsed extra text: rules, full area text, long lists. */
function More({ title, children }) {
  return (
    <details className="group mt-2 text-xs text-ink-soft">
      <summary className="cursor-pointer select-none font-medium text-brand-700 hover:underline">
        {title}
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}

function Rules({ title = "How is this decided?", items }) {
  if (!items?.length) return null;
  return (
    <More title={title}>
      <ul className="list-disc space-y-1 pl-5">
        {items.map((r) => (
          <li key={typeof r === "string" ? r : r.key}>
            {typeof r === "string" ? (
              r
            ) : (
              <>
                <strong>{r.label}:</strong> {r.rule}
              </>
            )}
          </li>
        ))}
      </ul>
    </More>
  );
}

/**
 * Label / value rows. Only filled values get a row (the source is on hover); fields nobody recorded are
 * listed once at the bottom instead of a "Not Available" row each.
 */
function Facts({ rows }) {
  const shown = rows.filter(
    ([, item]) =>
      item?.value ||
      (item?.verified === false && item?.candidates?.length) ||
      item?.note,
  );
  const missing = rows
    .filter(([, item]) => !shown.some(([, s]) => s === item))
    .map(([label]) => label);
  return (
    <>
      {shown.length > 0 && (
        <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
          {shown.map(([label, item]) => (
            <div
              key={label}
              className="flex min-w-0 items-baseline gap-2 text-sm"
              title={
                [item.note, item.source && `Source: ${item.source}`]
                  .filter(Boolean)
                  .join(" · ") || undefined
              }
            >
              <dt className="w-28 shrink-0 text-xs text-ink-muted">{label}</dt>
              <dd className="min-w-0 break-words">
                {item.value ? (
                  <span className="text-ink">{item.value}</span>
                ) : item.candidates?.length ? (
                  <span className="text-warning-ink">
                    Not Verified{" "}
                    <span className="text-xs text-ink-muted">
                      (one of {item.candidates.join(", ")})
                    </span>
                  </span>
                ) : (
                  <span className="text-xs text-ink-muted">{item.note}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {missing.length > 0 && (
        <p className="mt-2 text-xs text-ink-muted">
          {shown.length ? "Not available: " : "Nothing recorded yet: "}
          {missing.join(", ")}
        </p>
      )}
    </>
  );
}

const date = (v) => (v ? formatDate(v) : NA);

/* ------------- area text (Crop Master) -> short values; the full text stays under "Full area details" ------------- */

const parts = (v) =>
  String(v ?? "")
    .split(" · ")
    .map((x) => x.trim())
    .filter(Boolean);
const noNotes = (s) =>
  String(s ?? "")
    .replace(/\s*\[[^\]]*\]/g, "")
    .replace(/\s*\((live|updated|today)[^)]*\)/gi, "")
    .trim();
const uniq = (list) => [...new Set(list)];
const pieces = (v) =>
  String(v ?? "")
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean);

const short = {
  soil: (v) => noNotes(parts(v)[0]).replace(/\s*\(likely\)/i, "") || null,
  water: (v) => {
    const p = parts(v);
    return (
      [p[0], p[1]?.split(",")[0]].filter(Boolean).map(noNotes).join(" · ") ||
      null
    );
  },
  climate: (v) => {
    const p = parts(v);
    return (
      [p[0], p.find((x) => /^avg /i.test(x))]
        .filter(Boolean)
        .map(noNotes)
        .join(" · ") || null
    );
  },
  weather: (v) => {
    const p = parts(v).map(noNotes);
    const sky = p.length > 1 ? p[p.length - 1] : null;
    return (
      [p[0], sky && !/humidity/i.test(sky) ? sky : null]
        .filter(Boolean)
        .join(" · ") || null
    );
  },
  wind: (v) =>
    noNotes(parts(v)[0])
      .replace(/^now\s+/i, "")
      .replace(/,\s*gusts.*$/i, "") || null,
};

/** "Main crops: A, B | District speciality (X): C" -> [{ title, items }] */
function cropGroups(v) {
  return pieces(v).map((seg) => {
    const m = /^([^:]{2,60}):\s*(.*)$/.exec(seg);
    const list = (m ? m[2] : seg)
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    return { title: m ? m[1].trim() : null, items: uniq(list) };
  });
}

/** "Current season (Oct 2026): Rabi | Kharif (sow …, harvest …): A, B | …" -> { current, rows } */
function cropCalendar(v) {
  let current = null;
  const rows = [];
  for (const seg of pieces(v)) {
    const cur = /^current season[^:]*:\s*(.+)$/i.exec(seg);
    if (cur) {
      current = cur[1].trim();
      continue;
    }
    const m =
      /^([^(:]+?)\s*\(([^)]*)\):\s*(.+)$/.exec(seg) ||
      /^([^:]+):\s*(.+)$/.exec(seg);
    if (!m) continue;
    const [season, when, crops] =
      m.length === 4 ? [m[1], m[2], m[3]] : [m[1], "", m[2]];
    rows.push({
      season: season.trim(),
      when: when.trim(),
      crops: crops.trim(),
    });
  }
  return { current, rows };
}

/** "Crop: d1, d2; Crop2: …| Widespread in state: …" -> { list: [{ crop, diseases }], notes } */
function diseaseList(v, mainCrops) {
  const [first, ...rest] = pieces(v);
  const list = String(first ?? "")
    .split(";")
    .map((x) => /^([^:]+):\s*(.+)$/.exec(x.trim()))
    .filter(Boolean)
    .map((m) => ({ crop: m[1].trim(), diseases: m[2].trim() }));
  const rank = (c) => {
    const i = mainCrops.findIndex((x) => x.toLowerCase() === c.toLowerCase());
    return i < 0 ? 999 : i;
  };
  list.sort((a, b) => rank(a.crop) - rank(b.crop));
  return { list, notes: rest };
}

function Tile({ icon: Icon, label, value, title }) {
  if (!value) return null;
  return (
    <div
      className="flex min-w-0 items-start gap-2 rounded-lg bg-surface-muted/60 px-3 py-2"
      title={title}
    >
      {Icon && (
        <Icon className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden />
      )}
      <div className="min-w-0">
        <p className="text-micro font-medium uppercase tracking-wide text-ink-muted">
          {label}
        </p>
        <p className="break-words text-sm text-ink">{value}</p>
      </div>
    </div>
  );
}

function AreaProfile({ area }) {
  const full = (item) => item?.value || null;
  const src = (item) => (item?.source ? `Source: ${item.source}` : undefined);
  const groups = cropGroups(full(area.crops));
  const main =
    groups.find((g) => /main crops/i.test(g.title ?? "")) ?? groups[0];
  const otherGroups = groups.filter((g) => g !== main && g.title);
  const cal = cropCalendar(full(area.cropSeason));
  const dis = diseaseList(full(area.cropDiseases), main?.items ?? []);
  const isCurrent = (season) =>
    cal.current &&
    season.toLowerCase().startsWith(cal.current.toLowerCase().split(/\s/)[0]);
  const longRows = [
    ["Soil", area.soil],
    ["Water / rainfall", area.water],
    ["Climate", area.climate],
    ["Weather now", area.weather],
    ["Wind", area.wind],
    ["Main crops", area.crops],
    ["Crop calendar", area.cropSeason],
    ["Crop diseases", area.cropDiseases],
  ].filter(([, item]) => item?.value);

  return (
    <>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <Tile
          icon={FlaskConical}
          label="Soil pH"
          value={full(area.ph)}
          title={src(area.ph)}
        />
        <Tile
          icon={Layers}
          label="Soil type"
          value={short.soil(full(area.soil))}
          title={full(area.soil)}
        />
        <Tile
          icon={Droplets}
          label="Water / rain"
          value={short.water(full(area.water))}
          title={full(area.water)}
        />
        <Tile
          icon={Thermometer}
          label="Climate"
          value={short.climate(full(area.climate))}
          title={full(area.climate)}
        />
        <Tile
          icon={CloudSun}
          label="Weather now"
          value={short.weather(full(area.weather))}
          title={full(area.weather)}
        />
        <Tile
          icon={Wind}
          label="Wind now"
          value={short.wind(full(area.wind))}
          title={full(area.wind)}
        />
      </div>

      {main?.items.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Main crops of the area
          </p>
          <div className="flex flex-wrap gap-1.5">
            {main.items.map((c) => (
              <Badge key={c} tone="success">
                {c}
              </Badge>
            ))}
          </div>
          {otherGroups.length > 0 && (
            <p className="mt-1.5 text-xs text-ink-soft">
              {otherGroups.slice(0, 1).map((g) => (
                <span key={g.title}>
                  <span className="text-ink-muted">{g.title}:</span>{" "}
                  {g.items.join(", ")}
                </span>
              ))}
            </p>
          )}
        </div>
      )}

      {cal.rows.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Crop calendar{cal.current ? ` · now: ${cal.current}` : ""}
          </p>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-left text-xs">
              <tbody className="divide-y divide-line">
                {cal.rows.map((r) => (
                  <tr
                    key={r.season}
                    className={cn(isCurrent(r.season) && "bg-success-bg/50")}
                  >
                    <th className="w-28 whitespace-nowrap px-2.5 py-1.5 align-top font-semibold text-ink">
                      {r.season}
                      {isCurrent(r.season) && (
                        <span className="ml-1 font-normal text-success-ink">
                          (now)
                        </span>
                      )}
                    </th>
                    <td className="hidden w-48 px-2.5 py-1.5 align-top text-ink-muted sm:table-cell">
                      {r.when}
                    </td>
                    <td className="px-2.5 py-1.5 align-top text-ink">
                      {r.crops}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {dis.list.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Common diseases of the main crops
          </p>
          <ul className="space-y-0.5 text-sm">
            {dis.list.slice(0, 4).map((d) => (
              <li key={d.crop}>
                <span className="font-medium text-ink">{d.crop}:</span>{" "}
                <span className="text-ink-soft">{d.diseases}</span>
              </li>
            ))}
          </ul>
          {(dis.list.length > 4 || dis.notes.length > 0) && (
            <More title={`All diseases (${dis.list.length} crops)`}>
              <ul className="space-y-0.5">
                {dis.list.slice(4).map((d) => (
                  <li key={d.crop}>
                    <span className="font-medium text-ink">{d.crop}:</span>{" "}
                    {d.diseases}
                  </li>
                ))}
                {dis.notes.map((n) => (
                  <li key={n} className="text-ink-muted">
                    {n}
                  </li>
                ))}
              </ul>
            </More>
          )}
        </div>
      )}

      {longRows.length > 0 && (
        <More title="Full area details">
          <dl className="space-y-1.5">
            {longRows.map(([label, item]) => (
              <div key={label}>
                <dt className="font-semibold text-ink">{label}</dt>
                <dd className="break-words">{item.value}</dd>
              </div>
            ))}
          </dl>
        </More>
      )}
    </>
  );
}

const barTone = (v) =>
  v == null ? "brand" : v <= 25 ? "danger" : v <= 50 ? "warning" : "brand";

const AI_BAND_TONE = {
  excellent: "success",
  good: "brand",
  fair: "warning",
  poor: "danger",
};
const AI_TYPE_TONE = {
  guest: "neutral",
  registered: "info",
  first_time: "info",
  repeat: "brand",
  loyal: "success",
};
const AI_RISK_TONE = { high: "danger", medium: "warning", low: "success" };
const AI_SOURCE = {
  model: "AI model",
  history: "From their order history",
  estimated: "Estimated from their segment",
};
const aiPct = (v) =>
  v == null ? null : Math.min(99, Math.max(1, Math.round(v * 100)));

/** One gauge with its reasons under a "Why?" fold (as on AI Predictions > customer). */
function MeterCard({ title, gauge, badge, reasons, empty }) {
  return (
    <div className="flex min-w-0 flex-col items-center rounded-xl border border-line p-3">
      {gauge}
      {badge && <div className="mt-1">{badge}</div>}
      {(reasons?.length > 0 || empty) && (
        <details className="mt-2 w-full rounded-lg border border-line px-2.5 py-1.5 text-xs">
          <summary className="cursor-pointer font-medium text-ink select-none">
            Why? {title}
          </summary>
          {reasons?.length ? (
            <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-ink-soft">
              {reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-ink-muted">{empty}</p>
          )}
        </details>
      )}
    </div>
  );
}

/**
 * The customer's behaviour as meters: AI Customer Score (300-900), RTO risk and drop-off risk, exactly as
 * AI Predictions > customer shows them, plus engagement / RFM. The Score Management breakdown stays under a fold.
 */
function AiMeters({ ai, score, hasAccount }) {
  if (!ai) {
    return (
      <Section icon={Info} title="Customer behaviour (AI)">
        <p className="text-sm text-ink-muted">
          {hasAccount
            ? "The AI has not scored this customer yet (it scores customers with orders or website activity every night)."
            : "No website account for this mobile, so there is no behaviour to score yet."}
        </p>
        {score && <ScoreBreakdown score={score} />}
      </Section>
    );
  }
  const s = ai.score;
  const h = ai.history;
  const rtoPct = aiPct(ai.rto.risk);
  const churnPct = aiPct(ai.churn.risk);
  return (
    <Section
      icon={Info}
      title="Customer behaviour (AI)"
      hint="Same meters as AI Predictions"
    >
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <Badge tone={AI_TYPE_TONE[ai.type?.key] ?? "neutral"}>
          {ai.type?.label}
        </Badge>
        {ai.segment && (
          <Badge tone="neutral">Segment: {ai.segment.label}</Badge>
        )}
        {ai.rto.flagged && (
          <Badge tone="danger">Frequent RTO · prefer prepaid</Badge>
        )}
        {h?.engagement != null && (
          <Badge tone="info">
            Engagement {h.engagement}/100
            {h.rfm
              ? ` · RFM ${h.rfm.r ?? "–"}·${h.rfm.f ?? "–"}·${h.rfm.m ?? "–"}`
              : ""}
          </Badge>
        )}
        <a
          data-full-page
          href={`/admin/analytics/predictions/customer/${encodeURIComponent(ai.customer.id)}`}
          className="ml-auto text-xs font-medium text-brand-700 hover:underline"
        >
          Open AI profile
        </a>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <MeterCard
          title="the Customer Score"
          gauge={
            <Gauge
              label="Customer Score"
              value={s.score}
              min={s.min}
              max={s.max}
              zones={SCORE_ZONES}
              caption={s.band ? undefined : "Not enough data yet"}
              captionClassName="text-ink-muted"
              size={180}
            />
          }
          badge={
            s.band && (
              <Badge tone={AI_BAND_TONE[s.band.key] ?? "neutral"}>
                {s.band.label}
              </Badge>
            )
          }
          reasons={[
            "40% delivery reliability (low RTO risk)",
            "35% likely to order again (low drop-off risk)",
            "25% engagement (orders and website activity)",
          ]}
        />
        <MeterCard
          title="this RTO risk"
          gauge={
            <Gauge
              label="RTO Risk"
              value={rtoPct}
              min={0}
              max={100}
              zones={RISK_ZONES}
              display={rtoPct == null ? null : `${rtoPct}%`}
              caption={
                ai.rto.source
                  ? AI_SOURCE[ai.rto.source]
                  : "No delivered or returned orders yet"
              }
              captionClassName="text-ink-muted"
              size={180}
            />
          }
          badge={
            ai.rto.band && (
              <Badge tone={AI_RISK_TONE[ai.rto.band]}>
                {ai.rto.band} RTO risk (latest order)
              </Badge>
            )
          }
          reasons={ai.rto.reasons}
          empty={
            ai.rto.source === "history"
              ? "Based on how many of their past orders were returned."
              : "No recent order scored."
          }
        />
        <MeterCard
          title="this drop-off risk"
          gauge={
            <Gauge
              label="Drop-off Risk"
              value={churnPct}
              min={0}
              max={100}
              zones={RISK_ZONES}
              display={churnPct == null ? null : `${churnPct}%`}
              caption={
                ai.churn.source
                  ? AI_SOURCE[ai.churn.source]
                  : "Not enough history"
              }
              captionClassName="text-ink-muted"
              size={180}
            />
          }
          badge={
            ai.churn.band && (
              <Badge tone={AI_RISK_TONE[ai.churn.band]}>
                {ai.churn.band} drop-off risk
              </Badge>
            )
          }
          reasons={ai.churn.reasons}
          empty={
            ai.churn.source === "estimated"
              ? "Estimated from their segment (the drop-off model scores repeat customers only)."
              : "—"
          }
        />
      </div>
      {score && <ScoreBreakdown score={score} />}
    </Section>
  );
}

/** Score Management (0-100) breakdown, folded: one bar per behaviour. */
function ScoreBreakdown({ score }) {
  return (
    <More
      title={`Score Management breakdown (${Number(score.score).toFixed(0)}/100${score.rating ? ` · ${score.rating}` : ""})`}
    >
      <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {score.breakdown.map((m) => (
          <li key={m.key}>
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className={cn(m.score == null && "text-ink-muted")}>
                {m.label}
              </span>
              <span className="tabular text-ink-muted">
                {m.score == null ? "no data" : `${Math.round(m.score)}/100`}
              </span>
            </div>
            <ProgressBar
              value={m.score ?? 0}
              tone={barTone(m.score)}
              className="h-1.5"
              label={m.label}
            />
          </li>
        ))}
      </ul>
    </More>
  );
}

/* ----------------------------- the profile ----------------------------- */

/** `compact`: leaves out recent activity and chats (the Lead Details page already has those cards). */
/** One website visit (a day): searches, products viewed, cart, orders, crops named. */
function VisitCard({ title, visit }) {
  if (!visit) {
    return (
      <div className="rounded-lg bg-surface-muted/50 p-3">
        <p className="text-micro font-medium uppercase tracking-wide text-ink-muted">{title}</p>
        <p className="mt-1 text-sm text-ink-muted">No earlier visit recorded.</p>
      </div>
    );
  }
  const rows = [
    ["Searched", visit.searches.join(", ")],
    ["Viewed", visit.viewed.length ? `${visit.viewed.slice(0, 6).join(", ")}${visit.viewedCount > 6 ? ` +${visit.viewedCount - 6} more` : ""}` : ""],
    ["Added to cart", visit.cart.join(", ")],
    ["Ordered", visit.orders.map((o) => `${o.orderId}: ${o.items.join(", ")}`).join(" · ")],
    ["Bulk enquiry", visit.bulk.join(", ")],
  ].filter(([, v]) => v);
  return (
    <div className="min-w-0 rounded-lg bg-surface-muted/50 p-3">
      <p className="text-micro font-medium uppercase tracking-wide text-ink-muted">
        {title} · {formatDate(visit.date)}
        {visit.logins ? ` · logged in` : ""}
      </p>
      {rows.length ? (
        <dl className="mt-1.5 space-y-1 text-xs">
          {rows.map(([k, v]) => (
            <div key={k} className="flex gap-2">
              <dt className="w-24 shrink-0 text-ink-muted">{k}</dt>
              <dd className="min-w-0 break-words text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-1 text-xs text-ink-muted">Opened the website or app; no product activity recorded.</p>
      )}
      {visit.crops.length > 0 && (
        <p className="mt-1.5 flex flex-wrap gap-1">
          {visit.crops.map((c) => (
            <span key={c.crop} title={c.why}>
              <Badge tone="success">{c.crop}</Badge>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/** Website visits: what changed between the latest visit and the one before it, both side by side. */
function VisitsSection({ visits, lastCallAt }) {
  if (!visits) return null;
  const [latest, previous, ...older] = visits.list;
  const pending = visits.cameBackAt && (!lastCallAt || String(lastCallAt).slice(0, 10) < String(visits.cameBackAt).slice(0, 10));
  return (
    <Section
      icon={History}
      title="Website visits: then vs now"
      hint={visits.lastActiveAt ? `Last on site ${formatDateTime(visits.lastActiveAt)}` : undefined}
    >
      {pending && (
        <p className="mb-2 rounded-lg bg-warning-bg px-3 py-2 text-sm font-medium text-warning-ink">
          Came back to the website on {formatDateTime(visits.cameBackAt)} and has not been called since.
        </p>
      )}
      {latest ? (
        <>
          {visits.change.lines.length > 0 ? (
            <ul className="mb-2 list-disc space-y-0.5 pl-5 text-sm text-ink-soft">
              {visits.change.lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          ) : (
            <p className="mb-2 text-sm text-ink-soft">{visits.change.summary}</p>
          )}
          <div className="grid gap-2 md:grid-cols-2">
            <VisitCard title="Latest visit" visit={latest} />
            <VisitCard title="Previous visit" visit={previous} />
          </div>
          {older.length > 0 && (
            <More title={`Older visits (${older.length})`}>
              <div className="grid gap-2 md:grid-cols-2">
                {older.map((v) => (
                  <VisitCard key={v.date} title="Visit" visit={v} />
                ))}
              </div>
            </More>
          )}
        </>
      ) : (
        <p className="text-sm text-ink-muted">
          No website visit recorded for this customer in the last 120 days. Visits are known only after the customer logs in
          (searches are recorded from 1 Dec 2026).
        </p>
      )}
    </Section>
  );
}

/** Crop: recorded values with their source, then the guess from website activity (then / now). */
function CropBlock({ crop }) {
  if (!crop) return null;
  const { recorded, guess } = crop;
  const line = (list) =>
    list.map((c, i) => (
      <span key={`${c.crop}-${i}`} title={`${c.why}${c.date ? ` (${formatDate(c.date)})` : ""}`}>
        <Badge tone="neutral">{c.crop}</Badge>
      </span>
    ));
  return (
    <div className="mt-3 border-t border-line pt-2 text-xs">
      <p className="font-medium text-ink">Crop history</p>
      {recorded.length ? (
        <ul className="mt-1 space-y-0.5 text-ink-soft">
          {recorded.slice(0, 5).map((r, i) => (
            <li key={i}>
              <span className="font-medium text-ink">{r.crop}</span> · {r.source}
              {r.at ? ` · ${formatDate(r.at)}` : ""}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-ink-muted">No crop recorded by the customer, the sales team, an order or Krishi Salahkar.</p>
      )}
      {(guess.now.length > 0 || guess.then.length > 0) && (
        <div className="mt-2 space-y-1" title={guess.rule}>
          <p className="text-ink-muted">Guess from website activity (not confirmed, hover for why):</p>
          {guess.now.length > 0 && (
            <p className="flex flex-wrap items-center gap-1">
              <span className="w-12 shrink-0 text-ink-muted">Now</span>
              {line(guess.now)}
            </p>
          )}
          {guess.then.length > 0 && (
            <p className="flex flex-wrap items-center gap-1">
              <span className="w-12 shrink-0 text-ink-muted">Earlier</span>
              {line(guess.then)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function ProfileBody({ data, compact = false }) {
  const {
    profile: p,
    activity: a,
    risk,
    demographics: d,
    agriculture,
    segments,
    source,
    recent,
    chats,
  } = data;
  const riskStyle = RISK[risk.key] ?? RISK.new;
  const RiskIcon = riskStyle.icon;
  const area = agriculture.area;
  const rec = agriculture.recorded;
  const activeSegments = segments.filter((s) => s.active);
  const otherSegments = segments.filter((s) => !s.active);
  const b = risk.basis;

  return (
    <div className="space-y-3">
      {/* 1. short profile */}
      <section className="rounded-xl border border-line bg-surface-muted/40 p-3 sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-lg font-semibold text-ink">
              <UserRound
                className="size-5 shrink-0 text-brand-600"
                aria-hidden
              />
              <span className="truncate">{p.name || NA}</span>
            </p>
            <p className="mt-1 text-sm text-ink-soft">
              {p.mobile ? (
                <a
                  href={`tel:+91${p.mobile}`}
                  className="font-mono text-brand-700 hover:underline"
                >
                  {p.mobile}
                </a>
              ) : (
                NA
              )}
              {p.email ? <> · {p.email}</> : null}
              {p.accountName && p.accountName !== p.name ? (
                <> · Account name: {p.accountName}</>
              ) : null}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {p.hasAccount
                ? `Registered ${date(p.registeredAt)}${p.mobileVerified ? " · mobile verified" : " · mobile not verified"}`
                : "No website account for this mobile"}
              {` · Lead created ${date(p.leadCreatedAt)}`}
              {p.assignedTo
                ? ` · Assigned to ${p.assignedTo}`
                : " · Unassigned"}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <span title={risk.rule}>
              <Badge tone={riskStyle.tone} dot>
                {risk.label}
              </Badge>
            </span>
            <span title={source.basis}>
              <Badge tone={SOURCE_TONE[source.key] ?? "neutral"}>
                {source.label}
              </Badge>
            </span>
            <span
              title={
                p.customerType?.note || p.customerType?.source || undefined
              }
            >
              <Badge tone={p.customerType?.value ? "brand" : "neutral"}>
                {p.customerType?.value || "Farmer (default, not recorded)"}
              </Badge>
            </span>
            {p.status && <Badge tone="neutral">{p.status}</Badge>}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="Orders" value={a.orders} />
          <Stat label="Delivered" value={a.delivered} />
          <Stat label="RTO / Cancelled" value={`${a.rto} / ${a.cancelled}`} />
          <Stat
            label="Last order"
            value={a.lastOrderAt ? formatDate(a.lastOrderAt) : "None"}
          />
          <Stat
            label="Last seen on site"
            value={a.lastSeenAt ? formatDate(a.lastSeenAt) : NA}
          />
          <Stat
            label="Calls / last call"
            value={`${a.callAttempts}${a.lastCallAt ? ` · ${formatDate(a.lastCallAt)}` : ""}`}
          />
        </div>
      </section>

      {/* returning customer: latest visit against the one before it */}
      <VisitsSection visits={data.visits} lastCallAt={a.lastCallAt} />

      {/* behaviour meters (same score as Score Management / Customer 360) */}
      <AiMeters ai={data.ai} score={data.score} hasAccount={p.hasAccount} />

      {/* 2. risk + source + segments: one line each, details on demand */}
      <div className="grid gap-3 md:grid-cols-2">
        <Section icon={RiskIcon} title={`Risk: ${risk.label}`}>
          <p className="text-sm text-ink-soft">{risk.rule}</p>
          <p className="mt-1 text-xs text-ink-muted tabular">
            {b.closed} closed orders · RTO rate {b.rtoRate}% ·{" "}
            {b.lastClosedRtoStreak} RTO in a row
          </p>
          <Rules items={risk.rules} />
        </Section>
        <Section icon={ExternalLink} title={`Came from: ${source.label}`}>
          <p className="text-sm text-ink-soft">{source.basis}</p>
          <Rules items={source.rules} />
        </Section>
      </div>

      <Section icon={Info} title="Customer segments">
        {activeSegments.length ? (
          <ul className="space-y-1">
            {activeSegments.map((s) => (
              <li
                key={s.key}
                className="flex flex-wrap items-baseline gap-x-2 text-sm"
                title={s.rule}
              >
                <Badge tone="info">{s.label}</Badge>
                {s.detail && (
                  <span className="min-w-0 break-words text-xs text-ink-soft">
                    {s.detail}
                    {s.at ? ` · ${formatDate(s.at)}` : ""}
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">
            No recorded activity puts this customer in a segment yet.
          </p>
        )}
        {otherSegments.length > 0 && (
          <p className="mt-2 text-xs text-ink-muted">
            Not in: {otherSegments.map((s) => s.label).join(", ")}
          </p>
        )}
        <Rules
          items={segments.map((s) => ({
            key: s.key,
            label: s.label,
            rule: s.rule,
          }))}
        />
      </Section>

      {/* 3. location + farm */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Section
          icon={MapPin}
          title="Location"
          hint="Hover a value to see its source"
        >
          <Facts
            rows={[
              ["Village", d.village],
              ["Tehsil", d.tehsil],
              ["Block", d.block],
              ["Town", d.urbanBody],
              ["City", d.city],
              ["District", d.district],
              ["State", d.state],
              ["PIN code", d.pincode],
              ...(d.address ? [["Address", d.address]] : []),
            ]}
          />
        </Section>
        <Section
          icon={Sprout}
          title="Farm"
          hint="Told by the customer or the sales team"
        >
          <Facts
            rows={[
              ["Crop", rec.crop],
              ["Season", rec.season],
              ["Next crop", rec.nextSeasonCrop],
              ["Soil", rec.soil],
              ["Water", rec.water],
              ["Land holding", rec.landHolding],
            ]}
          />
          <CropBlock crop={agriculture.crop} />
        </Section>
      </div>

      {/* 4. area profile */}
      <Section
        icon={Leaf}
        title="Area profile (Crop Master)"
        hint={
          area
            ? `${area.source} · not tested on this farm${area.updatedAt ? ` · updated ${formatDate(area.updatedAt)}` : ""}`
            : undefined
        }
      >
        {area ? (
          <AreaProfile area={area} />
        ) : (
          <p className="text-sm text-ink-muted">
            {NA}: no PIN code or district is recorded for this customer, so the
            area cannot be looked up.
          </p>
        )}
      </Section>

      {/* 7. activity */}
      {!compact && (
        <Section icon={Info} title="Recent activity">
          <div className="grid gap-3 md:grid-cols-2">
            <List
              title="Orders"
              empty="No orders"
              items={recent.orders.map((o) => ({
                key: o.orderId,
                text: `${o.orderId} · ${o.bucket}`,
                sub: o.items,
                at: o.createdAt,
              }))}
            />
            <List
              title="In cart now"
              empty="Cart is empty"
              items={recent.cart.map((c, i) => ({
                key: i,
                text: `${c.name} × ${c.qty}`,
                at: c.addedAt,
              }))}
            />
            <List
              title="Recently viewed"
              empty="No product views recorded"
              items={recent.viewed.map((v, i) => ({
                key: i,
                text: v.name,
                sub: `${v.views} view${v.views === 1 ? "" : "s"}`,
                at: v.lastAt,
              }))}
            />
            <List
              title="Wishlist"
              empty="Wishlist is empty"
              items={recent.wishlist.map((w, i) => ({ key: i, text: w.name }))}
            />
            {recent.bulk.length > 0 && (
              <List
                title="Bulk enquiries"
                items={recent.bulk.map((b, i) => ({
                  key: i,
                  text: `${b.product} × ${b.qty}`,
                  sub: b.state,
                  at: b.at,
                }))}
              />
            )}
          </div>
        </Section>
      )}

      {/* Krishi Salahkar (AI agronomist): also on the Lead Details page */}
      <SalahkarSection data={chats.agronomist} />

      {/* website chatbot + WhatsApp */}
      {!compact && (
        <Section icon={MessageCircle} title="Chatbot & WhatsApp">
          <div className="space-y-3">
            <List
              title="Krishi Assistant (website chatbot)"
              empty="No chatbot messages from this customer"
              items={chats.assistant.map((c, i) => ({
                key: i,
                text: c.text,
                at: c.at,
              }))}
            />
            <div>
              <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <MessageCircle className="size-3.5" aria-hidden /> WhatsApp
                (last {chats.whatsapp.length})
              </p>
              {chats.whatsapp.length ? (
                <ul className="max-h-60 space-y-1.5 overflow-y-auto rounded-lg bg-surface-muted/40 p-2">
                  {chats.whatsapp.map((m) => (
                    <li
                      key={m.id}
                      className={cn(
                        "max-w-[85%] rounded-lg px-2.5 py-1.5 text-xs",
                        m.direction === "out"
                          ? "ml-auto bg-brand-50 text-ink"
                          : "bg-surface text-ink",
                      )}
                    >
                      <p className="whitespace-pre-line break-words">
                        {m.text}
                      </p>
                      <p className="mt-0.5 text-micro text-ink-muted">
                        {m.at ? formatDateTime(m.at) : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-muted">No WhatsApp messages.</p>
              )}
            </div>
          </div>
        </Section>
      )}
      <p className="text-right text-micro text-ink-muted">
        Profile built {formatDateTime(data.generatedAt)}
      </p>
    </div>
  );
}

/** Krishi Salahkar: AI summary, case notes (diagnosis + advice per chat) and the latest messages. */
function SalahkarSection({ data: s }) {
  if (!s) {
    return (
      <Section icon={Bot} title="Krishi Salahkar (AI agronomist)">
        <p className="text-sm text-ink-muted">
          This mobile has not used Krishi Salahkar.
        </p>
      </Section>
    );
  }
  const facts = [
    ["Problem", s.problem],
    ["Crop", s.crop],
    ["Wants to buy", s.productInterest],
    ["Products suggested", s.productsRecommended],
    ["Note for sales", s.note !== s.summary ? s.note : ""],
    ["Last farmer message", s.lastMessage],
  ].filter(([, v]) => v);
  return (
    <Section
      icon={Bot}
      title="Krishi Salahkar (AI agronomist)"
      hint={[
        `${s.chats} chat${s.chats === 1 ? "" : "s"}`,
        s.firstLogin && `using since ${formatDate(s.firstLogin)}`,
        s.lastChatAt && `last ${formatDateTime(s.lastChatAt)}`,
      ]
        .filter(Boolean)
        .join(" · ")}
    >
      {s.summary && <p className="text-sm text-ink">{s.summary}</p>}
      {facts.length > 0 && (
        <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {facts.map(([k, v]) => (
            <div key={k} className="flex min-w-0 items-baseline gap-2">
              <dt className="w-32 shrink-0 text-xs text-ink-muted">{k}</dt>
              <dd className="min-w-0 break-words text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {s.priority && (
        <p className="mt-2" title={s.priorityReason || undefined}>
          <Badge
            tone={
              s.priority === "Hot"
                ? "danger"
                : s.priority === "Warm"
                  ? "warning"
                  : "neutral"
            }
          >
            {s.priority} lead (AI)
          </Badge>
        </p>
      )}
      {s.caseNotes?.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Case notes
          </p>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {s.caseNotes.slice(0, 3).map((n, i) => (
              <li key={i} className="px-3 py-2 text-sm">
                <p className="font-medium text-ink">
                  {[n.crop, n.problem].filter(Boolean).join(" · ") ||
                    "Case note"}
                  {n.at && (
                    <span className="ml-2 text-xs font-normal text-ink-muted">
                      {formatDate(n.at)}
                    </span>
                  )}
                </p>
                {n.diagnosis && (
                  <p className="mt-0.5 text-xs text-ink-soft">
                    <span className="text-ink-muted">Diagnosis:</span>{" "}
                    {n.diagnosis}
                  </p>
                )}
                {n.advice && (
                  <p className="mt-0.5 text-xs text-ink-soft">
                    <span className="text-ink-muted">Advice:</span> {n.advice}
                  </p>
                )}
              </li>
            ))}
          </ul>
          {s.caseNotes.length > 3 && (
            <More title={`All case notes (${s.caseNotes.length})`}>
              <ul className="space-y-1.5">
                {s.caseNotes.slice(3).map((n, i) => (
                  <li key={i}>
                    <strong>
                      {[n.crop, n.problem].filter(Boolean).join(" · ")}
                    </strong>
                    {n.at ? ` (${formatDate(n.at)})` : ""}: {n.diagnosis}{" "}
                    {n.advice}
                  </li>
                ))}
              </ul>
            </More>
          )}
        </div>
      )}
      {s.messages?.length > 0 && (
        <More title={`Chat (last ${s.messages.length} messages)`}>
          <ul className="max-h-80 space-y-1.5 overflow-y-auto rounded-lg bg-surface-muted/40 p-2">
            {s.messages.map((m) => (
              <li
                key={m.id}
                className={cn(
                  "max-w-[85%] rounded-lg px-2.5 py-1.5 text-xs",
                  m.role === "farmer"
                    ? "bg-surface text-ink"
                    : "ml-auto bg-brand-50 text-ink",
                )}
              >
                <p className="mb-0.5 text-micro font-semibold uppercase text-ink-muted">
                  {m.role === "farmer" ? "Farmer" : "Krishi Salahkar"}
                  {m.photo ? " · photo" : ""}
                </p>
                <p className="whitespace-pre-line break-words">{m.text}</p>
                <p className="mt-0.5 text-micro text-ink-muted">
                  {m.at ? formatDateTime(m.at) : ""}
                </p>
              </li>
            ))}
          </ul>
        </More>
      )}
    </Section>
  );
}

function List({ title, items, empty }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">
        {title}
      </p>
      {items.length ? (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {items.slice(0, 10).map((it) => (
            <li key={it.key} className="px-3 py-1.5 text-sm">
              <p className="break-words text-ink">{it.text}</p>
              {(it.sub || it.at) && (
                <p className="break-words text-xs text-ink-muted">
                  {[it.sub, it.at && formatDate(it.at)]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-muted">{empty}</p>
      )}
    </div>
  );
}
