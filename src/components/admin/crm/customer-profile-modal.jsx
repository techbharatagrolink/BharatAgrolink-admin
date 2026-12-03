"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  ExternalLink,
  Info,
  Leaf,
  MapPin,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  Sprout,
  UserRound,
} from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { leadProfileAction } from "@/lib/actions/admin/crm-sheet";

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
 * Put once on the lead sheet. A plain click on a lead (any link to /admin/crm/leads/<id> on the page) opens the
 * profile modal instead of leaving the sheet: the URL gets ?profile=<id> (shallow, the list is not reloaded),
 * so filters, page and scroll stay; Close / Esc / browser Back return to the sheet. Ctrl / middle click and
 * "Open lead page" still open the full Lead Details page.
 */
export function LeadProfileLauncher() {
  const searchParams = useSearchParams();
  const profileId = searchParams.get("profile");
  const pushed = useRef(false);
  const [state, setState] = useState({ id: null, data: null, error: null });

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
      params.set("profile", match[1]);
      pushed.current = true;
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
  }, [profileId]);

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
          <a
            data-full-page
            href={`/admin/crm/leads/${encodeURIComponent(profileId)}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-sm font-medium text-brand-700 hover:bg-surface-muted"
          >
            <ExternalLink className="size-4" aria-hidden /> Open lead page
          </a>
          <button
            type="button"
            onClick={close}
            className="inline-flex h-9 items-center rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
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
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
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

/** A value with its source; null shows "Not Available", an unconfirmed value "Not Verified" with its candidates. */
function Fact({ label, item, wide }) {
  const value = item?.value;
  const unverified = item && item.verified === false && !value;
  return (
    <div
      className={cn(
        "min-w-0 rounded-lg bg-surface-muted/60 px-3 py-2",
        wide && "sm:col-span-2 lg:col-span-3",
      )}
    >
      <p className="text-micro font-medium uppercase tracking-wide text-ink-muted">
        {label}
      </p>
      {value ? (
        <p className="mt-0.5 break-words text-sm text-ink">{value}</p>
      ) : unverified ? (
        <p className="mt-0.5 text-sm text-warning-ink">
          Not Verified
          {item.candidates?.length ? (
            <span className="block text-xs text-ink-muted">
              One of: {item.candidates.join(", ")}
            </span>
          ) : null}
        </p>
      ) : (
        <p className="mt-0.5 text-sm text-ink-muted">{NA}</p>
      )}
      {(item?.source || item?.note) && (
        <p className="mt-0.5 break-words text-[11px] leading-4 text-ink-muted">
          {[item.note, item.source && `Source: ${item.source}`]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
    </div>
  );
}

function Grid({ children }) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {children}
    </div>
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

function Rules({ title = "How is this decided?", items }) {
  if (!items?.length) return null;
  return (
    <details className="mt-3 text-xs text-ink-soft">
      <summary className="cursor-pointer select-none font-medium text-brand-700">
        {title}
      </summary>
      <ul className="mt-2 list-disc space-y-1 pl-5">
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
    </details>
  );
}

const date = (v) => (v ? formatDate(v) : NA);

/* ----------------------------- the profile ----------------------------- */

/** `compact`: leaves out recent activity and chats (the Lead Details page already has those cards). */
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

  return (
    <div className="space-y-4">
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
            <span title={`${risk.rule}`}>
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
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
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
        {activeSegments.length > 0 && (
          <div
            className="mt-3 flex flex-wrap gap-1.5"
            aria-label="Customer segments"
          >
            {activeSegments.map((s) => (
              <span key={s.key} title={s.rule}>
                <Badge tone="info">{s.label}</Badge>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* 2. risk / safe and type */}
      <Section
        icon={RiskIcon}
        title={`Risk status: ${risk.label}`}
        hint="From the customer's closed orders"
      >
        <Grid>
          <Stat
            label="Closed orders (delivered + RTO)"
            value={risk.basis.closed}
          />
          <Stat label="RTO rate" value={`${risk.basis.rtoRate}%`} />
          <Stat
            label="RTO in a row (latest)"
            value={risk.basis.lastClosedRtoStreak}
          />
        </Grid>
        <p className="mt-2 text-xs text-ink-soft">
          <strong>Why:</strong> {risk.rule} ({risk.basis.delivered} delivered,{" "}
          {risk.basis.rto} RTO, {risk.basis.cancelled} cancelled of{" "}
          {risk.basis.orders} orders.)
        </p>
        <Rules items={risk.rules} />
      </Section>

      {/* 3. demographics */}
      <Section
        icon={MapPin}
        title="Location"
        hint="Recorded values first; tehsil and block from the pincode directory"
      >
        <Grid>
          <Fact label="Village" item={d.village} />
          <Fact label="Tehsil / sub-district" item={d.tehsil} />
          <Fact label="Development block" item={d.block} />
          <Fact label="City" item={d.city} />
          <Fact label="District" item={d.district} />
          <Fact label="State" item={d.state} />
          <Fact label="PIN code" item={d.pincode} />
          <Fact label="Town / urban body" item={d.urbanBody} />
          {d.address && <Fact label="Address" item={d.address} />}
        </Grid>
      </Section>

      {/* 4. agriculture */}
      <Section
        icon={Sprout}
        title="Farm (recorded)"
        hint="Told by the customer or saved by the sales team"
      >
        <Grid>
          <Fact label="Crop" item={rec.crop} />
          <Fact label="Season" item={rec.season} />
          <Fact label="Next season crop" item={rec.nextSeasonCrop} />
          <Fact label="Soil (customer)" item={rec.soil} />
          <Fact label="Water (customer)" item={rec.water} />
          <Fact label="Land holding" item={rec.landHolding} />
        </Grid>
      </Section>

      <Section
        icon={Leaf}
        title="Area profile (Crop Master)"
        hint={
          area
            ? `${area.source}${area.updatedAt ? ` · updated ${formatDate(area.updatedAt)}` : ""}`
            : undefined
        }
      >
        {area ? (
          <>
            <p className="mb-2 flex items-start gap-1.5 text-xs text-ink-muted">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Estimates for the customer&apos;s area (PIN code, or the district
              when no PIN is recorded): soil survey, 30-year climate, live
              weather. Not tested on this farmer&apos;s field.
            </p>
            <Grid>
              <Fact label="Soil pH" item={area.ph} />
              <Fact label="Soil type" item={area.soil} wide />
              <Fact label="Wind" item={area.wind} wide />
              <Fact label="Water / rainfall" item={area.water} wide />
              <Fact label="Climate" item={area.climate} wide />
              <Fact label="Weather now" item={area.weather} wide />
              <Fact label="Main crops of the area" item={area.crops} wide />
              <Fact label="Crop calendar" item={area.cropSeason} wide />
              <Fact
                label="Common crop diseases"
                item={area.cropDiseases}
                wide
              />
            </Grid>
          </>
        ) : (
          <p className="text-sm text-ink-muted">
            {NA}: no PIN code is recorded for this customer, so the area profile
            cannot be looked up.
          </p>
        )}
      </Section>

      {/* 5. segments */}
      <Section
        icon={Info}
        title="Customer segments"
        hint="From recorded activity only"
      >
        <ul className="grid gap-2 sm:grid-cols-2">
          {segments.map((s) => (
            <li
              key={s.key}
              className={cn(
                "rounded-lg border px-3 py-2",
                s.active ? "border-info-bg bg-info-bg/40" : "border-line",
              )}
            >
              <p className="flex items-center justify-between gap-2 text-sm">
                <span
                  className={cn(
                    "font-medium",
                    s.active ? "text-ink" : "text-ink-muted",
                  )}
                >
                  {s.label}
                </span>
                <Badge tone={s.active ? "info" : "neutral"}>
                  {s.active ? "Yes" : "No"}
                </Badge>
              </p>
              {s.active && s.detail && (
                <p className="mt-0.5 break-words text-xs text-ink-soft">
                  {s.detail}
                  {s.at ? ` · ${formatDate(s.at)}` : ""}
                </p>
              )}
              <p className="mt-0.5 text-[11px] leading-4 text-ink-muted">
                {s.rule}
              </p>
            </li>
          ))}
        </ul>
      </Section>

      {/* 6. acquisition source */}
      <Section
        icon={ExternalLink}
        title={`Acquisition source: ${source.label}`}
        hint={p.leadSource ? `Lead source: ${p.leadSource}` : undefined}
      >
        <p className="text-sm text-ink-soft">{source.basis}</p>
        <Rules items={source.rules} />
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

      {/* chatbot + Krishi Salahkar */}
      {!compact && (
        <Section icon={Bot} title="Chatbot & Krishi Salahkar (AI)">
          <div className="space-y-3">
            {chats.agronomist ? (
              <div className="rounded-lg bg-surface-muted/60 p-3 text-sm">
                <p className="font-medium text-ink">
                  Krishi Salahkar · {chats.agronomist.chats} chat
                  {chats.agronomist.chats === 1 ? "" : "s"}
                  {chats.agronomist.lastMessageAt
                    ? ` · last ${formatDateTime(chats.agronomist.lastMessageAt)}`
                    : ""}
                </p>
                {chats.agronomist.summary && (
                  <p className="mt-1 text-ink-soft">
                    {chats.agronomist.summary}
                  </p>
                )}
                <dl className="mt-2 grid gap-1 text-xs sm:grid-cols-2">
                  {[
                    ["Problem", chats.agronomist.problem],
                    ["Product interest", chats.agronomist.productInterest],
                    [
                      "Products suggested",
                      chats.agronomist.productsRecommended,
                    ],
                    ["Crop", chats.agronomist.crop],
                    ["Last message", chats.agronomist.lastMessage],
                  ]
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                      <div key={k} className="min-w-0">
                        <dt className="text-ink-muted">{k}</dt>
                        <dd className="break-words text-ink">{v}</dd>
                      </div>
                    ))}
                </dl>
              </div>
            ) : (
              <p className="text-sm text-ink-muted">
                Krishi Salahkar (AI): this number has not used it.
              </p>
            )}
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
                      <p className="mt-0.5 text-[10px] text-ink-muted">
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
      <p className="text-right text-[11px] text-ink-muted">
        Profile built {formatDateTime(data.generatedAt)}
      </p>
    </div>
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
