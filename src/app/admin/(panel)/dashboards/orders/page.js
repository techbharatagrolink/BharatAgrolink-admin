import { checkPermission } from "@/lib/auth/session";
import { getOrdersDashboard, RANGES } from "@/lib/services/admin/dashboards";
import { formatINR, formatNumber } from "@/lib/format";
import { PageHeader, StatCard, StatGrid } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ApiUnavailable, PermissionDenied } from "@/components/ui/states";
import { BarChart, DonutChart, HBarList } from "@/components/charts/charts";
import { RangeSwitch } from "@/components/admin/dashboard/range-switch";
import { RazorpayHistory, razorpayParams } from "@/components/admin/sales/razorpay-history";
import { getRazorpayPaymentHistory, razorpayFilters } from "@/lib/services/admin/razorpay-history";

export const metadata = { title: "Order Management Dashboard" };

/** Razorpay payment history (with UTR) for super admins; null for everyone else (the API refuses them too). */
async function loadRazorpay(user, sp) {
  if (!user?.role?.superAdmin) return null;
  const filters = razorpayFilters(razorpayParams(sp));
  try {
    return { filters, data: await getRazorpayPaymentHistory(user, filters) };
  } catch (err) {
    return { filters, error: err?.message || "The Razorpay payment history could not be loaded." };
  }
}

export default async function OrdersDashboardPage({ searchParams }) {
  const { user, allowed } = await checkPermission("dashboard.orders");
  if (!allowed) return (<><PageHeader title="Order Management Dashboard" /><PermissionDenied module="the order dashboard" /></>);
  const sp = (await searchParams) ?? {};
  const { range, from, to } = sp;
  const [result, rzp] = await Promise.all([
    getOrdersDashboard({ range, from, to }, user).then((data) => ({ data }), (error) => ({ error })),
    loadRazorpay(user, sp),
  ]);
  if (result.error) return (<><PageHeader title="Order Management Dashboard" /><ApiUnavailable error={result.error} what="the order dashboard" /></>);
  const d = result.data;
  return (
    <>
      <PageHeader
        title="Order Management Dashboard"
        description="Order volume, fulfilment funnel and payment mix. Statuses are tracked per order line (vendor invoice)."
        actions={<RangeSwitch pathname="/admin/dashboards/orders" ranges={RANGES} active={d.period.value} label={d.period.label} />}
      />
      <StatGrid className="xl:grid-cols-6">
        <StatCard label="Orders" value={formatNumber(d.stats.orders)} href="/admin/orders" />
        <StatCard label="Order lines" value={formatNumber(d.stats.lines)} />
        <StatCard label="Order value" value={formatINR(d.stats.gmv, { compact: true })} />
        <StatCard label="Multi-vendor orders" value={formatNumber(d.stats.multiVendor)} tone="info" />
        <StatCard label="Awaiting vendor acceptance" value={formatNumber(d.stats.awaitingAcceptance)} tone="warning" href="/admin/orders?status=Placed" />
        <StatCard label="Cancelled / rejected lines" value={formatNumber(d.stats.cancelled)} tone="danger" />
      </StatGrid>
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Orders by payment mode" />
          <CardBody>
            <BarChart data={d.trend} stacked series={[{ key: "COD", label: "COD" }, { key: "Prepaid", label: "Prepaid" }, { key: "Partial", label: "Partial (advance)" }]} label="Orders by payment mode" />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Fulfilment funnel" description="Order lines by stage" />
          <CardBody>
            <HBarList data={d.funnel} format={formatNumber} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Channel" />
          <CardBody>
            <DonutChart data={d.byChannel} label="Orders by channel" centerValue={formatNumber(d.stats.orders)} centerLabel="orders" />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Payment mode" />
          <CardBody>
            <DonutChart data={d.byPayment} label="Orders by payment mode" centerValue={formatNumber(d.stats.orders)} centerLabel="orders" />
          </CardBody>
        </Card>
      </div>
      {rzp && <RazorpayHistory path="/admin/dashboards/orders" data={rzp.data} error={rzp.error} filters={rzp.filters} />}
    </>
  );
}
