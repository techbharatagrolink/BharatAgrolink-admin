import { loadSeo, rangeParams } from "@/lib/services/admin/seo";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/page";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { IntegrationsCard, KpiCard, RangeNote, SeoLoadState, Unavailable, seoPage } from "@/components/admin/seo/seo-parts";
import { GscSyncButton, GscTestButton } from "@/components/admin/seo/gsc-buttons";
import { ExportButton } from "@/components/data-table/export-button";

export const metadata = { title: "SEO & Google" };

const pct = (v) => (v == null ? "—" : `${formatNumber(v)}%`);
const pos = (v) => (v == null ? "—" : formatNumber(v));
const pagePath = (url) => {
  try {
    const u = new URL(url);
    return `${u.pathname}${u.search}` || "/";
  } catch {
    return url;
  }
};

/** Daily clicks as bars (impressions in each bar's tooltip). Server-rendered SVG, no chart library. */
function ClicksTrend({ trend }) {
  const W = 720;
  const H = 160;
  const P = { l: 36, r: 8, t: 10, b: 22 };
  const max = Math.max(1, ...trend.map((d) => d.clicks));
  const bw = (W - P.l - P.r) / trend.length;
  const y = (v) => P.t + (H - P.t - P.b) * (1 - v / max);
  const ticks = [0, Math.round(max / 2), max];
  const labelEvery = Math.max(1, Math.ceil(trend.length / 8));
  const total = trend.reduce((s, d) => s + d.clicks, 0);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Google clicks per day: ${formatNumber(total)} in ${trend.length} days, highest ${formatNumber(max)}.`}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} className="stroke-line" strokeWidth="1" />
          <text x={P.l - 5} y={y(t) + 3} textAnchor="end" className="fill-ink-muted text-[10px]">
            {formatNumber(t)}
          </text>
        </g>
      ))}
      {trend.map((d, i) => (
        <g key={d.date}>
          <rect x={P.l + i * bw + bw * 0.15} y={y(d.clicks)} width={Math.max(1, bw * 0.7)} height={Math.max(0, H - P.b - y(d.clicks))} className="fill-brand-600">
            <title>{`${formatDate(d.date)}: ${formatNumber(d.clicks)} clicks, ${formatNumber(d.impressions)} impressions`}</title>
          </rect>
          {i % labelEvery === 0 && (
            <text x={P.l + i * bw + bw / 2} y={H - 6} textAnchor="middle" className="fill-ink-muted text-[10px]">
              {d.date.slice(5)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

/** A table of queries or pages. `extra` = additional columns [{ label, cell(row) }]. */
function RowsTable({ rows, label = "Query", extra = [], empty, link = false, max = 25 }) {
  if (!rows?.length) return <Unavailable>{empty}</Unavailable>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead className="text-left text-xs text-ink-muted">
          <tr>
            <th className="px-4 py-2 font-medium">{label}</th>
            <th className="px-3 py-2 text-right font-medium">Clicks</th>
            <th className="px-3 py-2 text-right font-medium">Impressions</th>
            <th className="px-3 py-2 text-right font-medium">CTR</th>
            <th className="px-3 py-2 text-right font-medium">Position</th>
            {extra.map((c) => (
              <th key={c.label} className="px-3 py-2 text-right font-medium">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.slice(0, max).map((r) => (
            <tr key={r.key}>
              <td className="max-w-xs px-4 py-2 text-ink">
                {link ? (
                  <a href={r.value} target="_blank" rel="noreferrer" className="block truncate text-brand-700 hover:underline" title={r.value}>
                    {pagePath(r.value)}
                  </a>
                ) : (
                  <span className="block truncate" title={r.value}>
                    {r.value}
                  </span>
                )}
                {r.group && !r.brand && <span className="text-xs text-ink-muted">{r.group}</span>}
                {r.brand && <span className="text-xs text-ink-muted">Brand</span>}
              </td>
              <td className="px-3 py-2 text-right tabular">{formatNumber(r.clicks)}</td>
              <td className="px-3 py-2 text-right tabular">{formatNumber(r.impressions)}</td>
              <td className="px-3 py-2 text-right tabular">{pct(r.ctr)}</td>
              <td className="px-3 py-2 text-right tabular">{pos(r.position)}</td>
              {extra.map((c) => (
                <td key={c.label} className="px-3 py-2 text-right tabular">
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const moved = (r) =>
  r.positionChange == null ? "—" : (
    <span className={r.positionChange > 0 ? "text-success-ink" : "text-danger-ink"}>
      {r.positionChange > 0 ? "▲" : "▼"} {formatNumber(Math.abs(r.positionChange))} (was {pos(r.previousPosition)})
    </span>
  );

const exportMatrix = (rows) => rows.map((r) => [r.value, r.brand ? "Brand" : r.group ?? "", r.clicks, r.impressions, r.ctr ?? "", r.position ?? "", r.previousPosition ?? ""]);
const EXPORT_HEADERS = ["Query", "Group", "Clicks", "Impressions", "CTR %", "Avg position", "Previous position"];

/**
 * SEO & Google (SEO & AI Search Visibility subtasks 2 and 14): Search Console performance, top
 * queries and pages, brand vs non-brand, keyword groups, keyword opportunities and sitemaps.
 * Only Search Console data: other sites' rankings are not available from Google, so competitors
 * are compared in AI answers (AI Recommendations).
 */
export default async function SeoSearchPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const page = await seoPage({
    title: "SEO & Google",
    description: "Google Search Console clicks, impressions and positions, keywords and keyword opportunities.",
    range: true,
  });
  if (page.denied) return page.denied;

  const result = await loadSeo(page.user, "search-performance", rangeParams(sp));
  const blocked = SeoLoadState({ result, what: "SEO & Google" });
  if (blocked)
    return (
      <>
        {page.header(null)}
        {blocked}
      </>
    );

  const d = result.data;
  const gsc = d.integrations?.[0];
  const actions = page.canEdit && gsc?.state !== "not_connected" && (
    <div className="flex flex-wrap items-center gap-2">
      <GscTestButton />
      <GscSyncButton />
    </div>
  );

  if (d.status === "unavailable")
    return (
      <>
        {page.header(d.range)}
        <RangeNote range={d.range} />
        <div className="grid gap-4 xl:grid-cols-3">
          <Card className="min-w-0 xl:col-span-2">
            <CardHeader title="Google Search Console" actions={actions} />
            <Unavailable>{d.reason}</Unavailable>
          </Card>
          <IntegrationsCard integrations={d.integrations} />
        </div>
      </>
    );

  const k = d.keywords;
  const split = k.brandSplit;
  return (
    <>
      {page.header(d.range)}
      <RangeNote range={d.range} />
      {d.partial && (
        <Notice tone="info" title="Partial range">
          {d.partial}
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {d.kpis.map((kpi) => (
          <KpiCard key={kpi.key} kpi={{ ...kpi, status: d.status, source: `Google Search Console (${d.site})`, lastSyncAt: gsc?.lastSuccessAt }} />
        ))}
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Clicks per day"
          description={`Data through ${d.dataThrough ? formatDate(d.dataThrough) : "—"}. ${d.note}`}
          actions={actions}
        />
        <div className="px-4 py-3">
          <ClicksTrend trend={d.trend} />
        </div>
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="min-w-0">
          <CardHeader title="Brand vs non-brand" description="Brand = the query contains a brand term (Settings)." />
          <ul className="divide-y divide-line text-sm">
            {[
              ["Brand", split.brand],
              ["Non-brand", split.nonBrand],
            ].map(([label, s]) => (
              <li key={label} className="px-4 py-2.5">
                <span className="block font-medium text-ink">{label}</span>
                <span className="block text-xs text-ink-muted">
                  {formatNumber(s.clicks)} clicks · {formatNumber(s.impressions)} impressions · CTR {pct(s.ctr)} · position {pos(s.position)} · {formatNumber(s.queries)} queries
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader title="Keyword groups (non-brand)" description="Each query counts in the first group with a term it contains. Groups are editable in Settings." />
          {k.groups.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-sm">
                <thead className="text-left text-xs text-ink-muted">
                  <tr>
                    <th className="px-4 py-2 font-medium">Group</th>
                    <th className="px-3 py-2 text-right font-medium">Queries</th>
                    <th className="px-3 py-2 text-right font-medium">Clicks</th>
                    <th className="px-3 py-2 text-right font-medium">Impressions</th>
                    <th className="px-3 py-2 text-right font-medium">CTR</th>
                    <th className="px-3 py-2 text-right font-medium">Position</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {k.groups.map((g) => (
                    <tr key={g.name}>
                      <td className="px-4 py-2 text-ink">{g.name}</td>
                      <td className="px-3 py-2 text-right tabular">{formatNumber(g.queries)}</td>
                      <td className="px-3 py-2 text-right tabular">{formatNumber(g.clicks)}</td>
                      <td className="px-3 py-2 text-right tabular">{formatNumber(g.impressions)}</td>
                      <td className="px-3 py-2 text-right tabular">{pct(g.ctr)}</td>
                      <td className="px-3 py-2 text-right tabular">{pos(g.position)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Unavailable>No non-brand queries in this range.</Unavailable>
          )}
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Keyword opportunities: close to the top"
          description={`${k.rules.strikingDistance.label} (at least ${k.rules.strikingDistance.minImpressions} impressions, non-brand). Improve the matching page's title, description and content.`}
          actions={<ExportButton name="seo-keyword-opportunities" headers={EXPORT_HEADERS} matrix={exportMatrix(k.strikingDistance)} />}
        />
        <RowsTable rows={k.strikingDistance} extra={[{ label: "Change", cell: moved }]} empty="No query ranks 4-20 with enough impressions in this range." />
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader title="Low click-through" description={`${k.rules.lowCtr.label}. Usually fixed by a better title and description.`} />
          <RowsTable rows={k.lowCtr} extra={[{ label: "Usual CTR", cell: (r) => pct(r.expectedCtr) }]} empty="No top-5 query with unusually low clicks." max={15} />
        </Card>
        <Card className="min-w-0">
          <CardHeader title="Devices" description="Where the searches come from." />
          <RowsTable rows={d.devices} label="Device" empty="No device data." />
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader title="Rising" description={`${k.rules.movers.label}: improved.`} />
          <RowsTable rows={k.rising} extra={[{ label: "Change", cell: moved }]} empty="No query improved by 3+ places." max={15} />
        </Card>
        <Card className="min-w-0">
          <CardHeader title="Falling" description={`${k.rules.movers.label}: dropped.`} />
          <RowsTable rows={k.falling} extra={[{ label: "Change", cell: moved }]} empty="No query dropped by 3+ places." max={15} />
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader title="New queries" description="Non-brand queries with impressions now but none in the previous period." />
          <RowsTable rows={k.newQueries} empty="No new queries (or no previous period stored yet)." max={15} />
        </Card>
        <Card className="min-w-0">
          <CardHeader title="Lost queries" description="Queries that brought clicks in the previous period and have no impressions now." />
          <RowsTable rows={k.lostQueries} empty="No query lost its clicks." max={15} />
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Top queries"
          description="By clicks, then impressions."
          actions={<ExportButton name="seo-top-queries" headers={EXPORT_HEADERS} matrix={exportMatrix(d.topQueries)} />}
        />
        <RowsTable rows={d.topQueries} empty="No query data." max={50} />
      </Card>

      <Card className="mt-4">
        <CardHeader title="Top pages" description="By clicks, then impressions." />
        <RowsTable rows={d.topPages} label="Page" link empty="No page data." max={30} />
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader title="Sitemaps in Search Console" description={d.lastSync?.at ? `As of the last sync, ${formatDateTime(d.lastSync.at)}.` : null} />
          {Array.isArray(d.sitemaps) && d.sitemaps.length ? (
            <ul className="divide-y divide-line">
              {d.sitemaps.map((s) => (
                <li key={s.path} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate text-ink">{s.path}</span>
                    <span className="block text-xs text-ink-muted">
                      {formatNumber(s.submitted)} URLs · last read {s.lastDownloaded ? formatDateTime(s.lastDownloaded) : "never"}
                      {s.isPending ? " · processing" : ""}
                    </span>
                  </span>
                  <Badge tone={s.errors ? "danger" : s.warnings ? "warning" : "success"}>{s.errors ? `${s.errors} errors` : s.warnings ? `${s.warnings} warnings` : "OK"}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <Unavailable>{d.sitemaps?.error ?? "No sitemap is submitted in Search Console. Submit https://bharatagrolink.com/sitemap.xml there."}</Unavailable>
          )}
        </Card>
        <IntegrationsCard integrations={d.integrations} />
      </div>
    </>
  );
}
