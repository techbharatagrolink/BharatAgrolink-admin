import { Card, CardHeader } from "@/components/ui/card";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { StatCard, StatGrid } from "@/components/ui/page";
import { FilterForm } from "@/components/data-table/filter-form";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { blank, day, dispatchPage, istToday, link, LoadError, money } from "@/components/admin/dispatch/ui";
import { canExport } from "@/lib/auth/permissions";
import { loadDispatch } from "@/lib/services/admin/dispatch";

export const metadata = { title: "Accountability" };

const pct = (v) => (v == null ? "—" : `${v}%`);
const tone = (v) => (v == null ? "neutral" : v >= 95 ? "success" : "danger");

export default async function AccountabilityPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const to = day(sp.to) || istToday();
  const from = day(sp.from) || new Date(Date.parse(to) - 6 * 864e5).toISOString().slice(0, 10);
  const { user, denied, header } = await dispatchPage({ permission: "dispatch.report", title: "Accountability", description: "Who dispatched on time and who caused each delay, for orders placed in the chosen dates. Delays count against a person or seller only after the reason is confirmed." });
  if (denied) return denied;
  const { data, error } = await loadDispatch(user, "accountability", { from, to });
  const name = (s) => (canExport(user) ? s : undefined);
  const s = data?.summary;
  const noParcels = blank({ title: "No parcels in these dates", description: "Only orders placed in the chosen dates count. Choose a longer range of up to 3 months." });
  return (
    <>
      {header(canExport(user) ? <a href={link("/admin/dispatch-control/export", { kind: "audit", from, to })} className="inline-flex h-9 items-center rounded-md border border-line-strong bg-surface px-3.5 text-button font-medium text-ink hover:bg-surface-muted">Export audit log</a> : null)}
      <FilterForm action="/admin/accountability" className="mb-4 flex flex-wrap items-end gap-2">
        <div className="w-full sm:w-64"><DateRangePicker fromName="from" toName="to" defaultFrom={from} defaultTo={to} label="Orders placed" applyLabel="Done" clearable={false} /></div>
        <button type="submit" className="h-9 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white">Show</button>
      </FilterForm>
      {error ? <LoadError error={error} what="the accountability report" /> : (
        <div className="space-y-5">
          <StatGrid>
            <StatCard label="Manifest and pickup on time" value={pct(s.dispatchCompliance)} hint={`Target ${s.target}% · ${s.parcels} parcels`} tone={tone(s.dispatchCompliance)} />
            <StatCard label="Reviewed on time" value={pct(s.reviewOnTime)} tone={tone(s.reviewOnTime)} />
            <StatCard label="Manifest on time" value={pct(s.manifestOnTime)} tone={tone(s.manifestOnTime)} />
            <StatCard label="Pickup on time" value={pct(s.pickupOnTime)} tone={tone(s.pickupOnTime)} />
            <StatCard label="Delay cases" value={s.exceptions} hint={`${s.unconfirmed} without a confirmed reason`} tone="neutral" />
            <StatCard label="Cases without owner" value={s.unowned} hint="Target 0" tone={s.unowned ? "danger" : "success"} />
          </StatGrid>
          <Card>
            <CardHeader title="Operations staff" />
            <MiniTable exportName={name("staff-accountability")} empty={noParcels} columns={[
              { key: "name", label: "Name", width: 190 }, { key: "parcels", label: "Parcels", width: 130, align: "right" }, { key: "reviewOnTime", label: "Reviewed on time", width: 200, align: "right", render: (r) => pct(r.reviewOnTime) }, { key: "manifestOnTime", label: "Manifest on time", width: 200, align: "right", render: (r) => pct(r.manifestOnTime) },
              { key: "staffDelays", label: "Own delays", width: 150, align: "right" }, { key: "openCases", label: "Open cases", width: 150, align: "right" }, { key: "casesWithoutAction", label: "Cases without action", width: 220, align: "right" },
            ]} rows={data.staff.map((r) => ({ ...r, id: r.name }))} />
          </Card>
          <Card>
            <CardHeader title="Sellers" />
            <MiniTable exportName={name("seller-accountability")} empty={noParcels} columns={[
              { key: "sellerName", label: "Seller", width: 240, render: (r) => r.sellerName || r.sellerId }, { key: "parcels", label: "Parcels", width: 130, align: "right" }, { key: "pickupOnTime", label: "Pickup on time", width: 180, align: "right", render: (r) => pct(r.pickupOnTime) },
              { key: "sellerDelays", label: "Seller's delays", width: 180, align: "right" }, { key: "otherDelays", label: "Courier / internal delays", width: 250, align: "right" }, { key: "unconfirmed", label: "Not confirmed", width: 170, align: "right" }, { key: "leaves", label: "Leaves", width: 130, align: "right" },
              { key: "penalties", label: "Penalties", width: 140, align: "right" }, { key: "penaltyAmount", label: "Penalty amount", width: 190, align: "right", render: (r) => money(r.penaltyAmount) }, { key: "appeals", label: "Appeals", width: 130, align: "right" },
            ]} rows={data.sellers.map((r) => ({ ...r, id: r.sellerId }))} />
          </Card>
          <Card>
            <CardHeader title="Delays by reason" />
            <MiniTable exportName={name("delay-reasons")} columns={[{ key: "label", label: "Reason" }, { key: "responsible", label: "Counts against" }, { key: "confirmed", label: "Confirmed", align: "right" }, { key: "unconfirmed", label: "Not confirmed", align: "right" }]} rows={data.reasons.map((r) => ({ ...r, id: r.reason }))} />
          </Card>
        </div>
      )}
    </>
  );
}
