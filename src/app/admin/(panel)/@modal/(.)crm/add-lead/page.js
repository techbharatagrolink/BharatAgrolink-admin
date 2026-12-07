import { RouteModal } from "@/components/ui/route-modal";
import AddLeadPage from "@/app/admin/(panel)/crm/add-lead/page";

/** "Add Lead" opened from inside the panel: the same page in a pop-up over the list (full page when opened directly). */
export default function AddLeadPageModal() {
  return (
    <RouteModal title="Add Lead">
      <AddLeadPage />
    </RouteModal>
  );
}
