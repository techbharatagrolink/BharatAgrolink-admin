import { RouteModal } from "@/components/ui/route-modal";
import CreateBulkOrderPage from "@/app/admin/(panel)/bulk-orders/new/page";

/** "Create Order" opened from inside the panel: the same page in a pop-up over the list (full page when opened directly). */
export default function CreateBulkOrderPageModal({ searchParams }) {
  return (
    <RouteModal title="Create Order">
      <CreateBulkOrderPage searchParams={searchParams} />
    </RouteModal>
  );
}
