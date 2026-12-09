import { CalendarRange, Download, FileSpreadsheet } from "lucide-react";
import { loadSeo, rangeParams } from "@/lib/services/admin/seo";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/page";
import { buttonClasses } from "@/components/ui/button";
import { canExport } from "@/lib/auth/permissions";
import { formatDate, formatNumber } from "@/lib/format";
import { SeoLoadState, seoPage } from "@/components/admin/seo/seo-parts";
import { RouteExportDropdown } from "@/components/data-table/export-button";

export const metadata = { title: "SEO Reports" };

const show = (v) => (v == null || v === "" ? "—" : typeof v === "number" ? formatNumber(v) : String(v));

function ReportCard({ report, href, allowed }) {
  const ok = report.status === "ok";
  const rows = (report.sheets ?? []).reduce((s, sh) => s + sh.rows, 0);
  return (
    <Card className="flex min-w-0 flex-col">
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ink">{report.label}</h2>
          <p className="mt-0.5 text-xs text-ink-muted">{report.description}</p>
        </div>
        <Badge tone={ok ? "success" : "neutral"}>{ok ? "Ready" : "Data unavailable"}</Badge>
      </div>

      {ok ? (
        <>
          {report.summary?.length > 0 && (
            <dl className="mt-3 grid grid-cols-2 gap-2 px-4">
              {report.summary.map((s) => (
                <div key={s.label} className="rounded-lg border border-line px-3 py-2">
                  <dt className="text-micro text-ink-muted">{s.label}</dt>
                  <dd className="mt-0.5 truncate text-base font-semibold text-ink tabular">{show(s.value)}</dd>
                </div>
              ))}
            </dl>
          )}
          {report.reason && <p className="mt-2 px-4 text-xs text-warning-ink">{report.reason}</p>}
          <p className="mt-3 px-4 text-xs text-ink-muted">{report.sheets.map((s) => `${s.name} (${formatNumber(s.rows)} rows)`).join(" · ")}</p>
        </>
      ) : (
        <p className="mt-3 px-4 text-xs text-ink-muted">{report.reason}</p>
      )}

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-line px-4 py-2.5 pt-2.5">
        <span className="flex items-center gap-1.5 text-xs text-ink-muted">
          <CalendarRange className="size-3.5" aria-hidden />
          {report.rangeBased ? "Follows the date range" : "Current state (not tied to the dates)"}
        </span>
        {ok && rows > 0 && allowed && <RouteExportDropdown href={href} label="Download" size="xs" />}
      </div>
    </Card>
  );
}

/** SEO Reports (task #104, subtask 12): every module as a downloadable Excel / CSV for the chosen dates. */
export default async function SeoReportsPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const page = await seoPage({ title: "SEO Reports", description: "Pick a date range and download the SEO & AI Command Center data as Excel or CSV.", range: true });
  if (page.denied) return page.denied;

  const result = await loadSeo(page.user, "reports", rangeParams(sp));
  const blocked = SeoLoadState({ result, what: "SEO Reports" });
  if (blocked)
    return (
      <>
        {page.header(null)}
        {blocked}
      </>
    );

  const { range, reports } = result.data;
  const allowed = canExport(page.user);
  const qs = new URLSearchParams({ from: range.from, to: range.to });
  const href = (key) => `/admin/seo/reports/export?report=${key}&${qs}`;
  const ready = reports.filter((r) => r.status === "ok").length;

  return (
    <>
      {page.header(range)}

      <Card className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-success-bg text-success-ink">
              <FileSpreadsheet className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">Full SEO report</p>
              <p className="text-xs text-ink-muted">
                {formatDate(range.from)} – {formatDate(range.to)} ({range.days} days) · {ready} of {reports.length} reports have data · one Excel file with a cover
                sheet and every table
              </p>
            </div>
          </div>
          {allowed && ready > 0 && (
            <a href={`${href("all")}&format=xlsx`} download className={buttonClasses({ variant: "primary", size: "sm", className: "gap-1.5" })}>
              <Download className="size-4" aria-hidden /> Download all (Excel)
            </a>
          )}
        </div>
      </Card>

      {!allowed && (
        <Notice tone="info" title="Downloads are for super admins">
          You can see what each report holds; ask a super admin to download the files.
        </Notice>
      )}

      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {reports.map((r) => (
          <ReportCard key={r.key} report={r} href={href(r.key)} allowed={allowed} />
        ))}
      </div>

      <Card className="mt-4">
        <CardHeader title="About these files" />
        <ul className="list-disc space-y-1 pb-4 pl-9 pr-4 text-xs text-ink-muted">
          <li>Numbers come from the same data as the other SEO screens, so a file matches what you see there.</li>
          <li>Excel holds every table of a report; CSV holds its main table (keywords, orders, issues…).</li>
          <li>Website health, product data and tasks show the current state; the other reports follow the date range above.</li>
          <li>Every download is recorded in the SEO activity log.</li>
        </ul>
      </Card>
    </>
  );
}
