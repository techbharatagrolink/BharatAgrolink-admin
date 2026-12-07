import { RouteModal } from "@/components/ui/route-modal";
import CreateRfqPage from "@/app/admin/(panel)/b2b/rfqs/new/page";

/** "Create RFQ" opened from inside the panel: the same page in a pop-up over the list (full page when opened directly). */
export default function CreateRfqPageModal() {
  return (
    <RouteModal title="Create RFQ">
      <CreateRfqPage />
    </RouteModal>
  );
}
