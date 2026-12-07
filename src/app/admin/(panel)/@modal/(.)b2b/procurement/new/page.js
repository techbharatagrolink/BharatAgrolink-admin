import { RouteModal } from "@/components/ui/route-modal";
import NewProcurementRfqPage from "@/app/admin/(panel)/b2b/procurement/new/page";

/** "New Supplier RFQ" opened from inside the panel: the same page in a pop-up over the list (full page when opened directly). */
export default function NewProcurementRfqPageModal() {
  return (
    <RouteModal title="New Supplier RFQ">
      <NewProcurementRfqPage />
    </RouteModal>
  );
}
