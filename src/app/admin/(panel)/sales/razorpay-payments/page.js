import { getCurrentAdmin } from "@/lib/auth/session";
import { ApiError } from "@/lib/api";
import { PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { RazorpayHistory, razorpayParams } from "@/components/admin/sales/razorpay-history";
import { getRazorpayPaymentHistory, razorpayFilters } from "@/lib/services/admin/razorpay-history";

export const metadata = { title: "Razorpay Payment" };

const PATH = "/admin/sales/razorpay-payments";

/**
 * Sales > Razorpay Payment: every Razorpay payment with its UTR. The API decides who sees what: super admins get
 * the totals, every column and Export; the sales team the list and its filters only; everyone else is refused.
 */
export default async function RazorpayPaymentsPage({ searchParams }) {
  const user = await getCurrentAdmin();
  const filters = razorpayFilters(razorpayParams((await searchParams) ?? {}));
  let data = null;
  let error = null;
  try {
    data = await getRazorpayPaymentHistory(user, filters);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      return (
        <>
          <PageHeader title="Razorpay Payment" />
          <PermissionDenied module="Razorpay payments (super admins and the sales team)" />
        </>
      );
    }
    error = err?.message || "The Razorpay payment history could not be loaded.";
  }
  // only the API's word: 'full' for a super admin; the sales team (and anything unexpected) gets the list only
  const full = data ? data.access === "full" : Boolean(user?.role?.superAdmin);
  return (
    <>
      <PageHeader
        title="Razorpay Payment"
        description={full ? "Every Razorpay payment with its UTR, method, status, fees and the order it paid for." : "Every Razorpay payment with its UTR, method, status and the order it paid for."}
      />
      <RazorpayHistory path={PATH} data={data} error={error} filters={filters} full={full} />
    </>
  );
}
