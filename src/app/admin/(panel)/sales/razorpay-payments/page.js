import { getCurrentAdmin } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { RazorpayHistory, razorpayParams } from "@/components/admin/sales/razorpay-history";
import { getRazorpayPaymentHistory, razorpayFilters } from "@/lib/services/admin/razorpay-history";

export const metadata = { title: "Razorpay Payment" };

const PATH = "/admin/sales/razorpay-payments";

/** Sales > Razorpay Payment: every Razorpay payment with its UTR, for super admins only (the API refuses everyone else too). */
export default async function RazorpayPaymentsPage({ searchParams }) {
  const user = await getCurrentAdmin();
  if (!user?.role?.superAdmin) {
    return (
      <>
        <PageHeader title="Razorpay Payment" />
        <PermissionDenied module="Razorpay payments (super admins only)" />
      </>
    );
  }
  const filters = razorpayFilters(razorpayParams((await searchParams) ?? {}));
  let data = null;
  let error = null;
  try {
    data = await getRazorpayPaymentHistory(user, filters);
  } catch (err) {
    error = err?.message || "The Razorpay payment history could not be loaded.";
  }
  return (
    <>
      <PageHeader title="Razorpay Payment" description="Every Razorpay payment with its UTR, method, status, fees and the order it paid for. Visible to super admins only." />
      <RazorpayHistory path={PATH} data={data} error={error} filters={filters} />
    </>
  );
}
