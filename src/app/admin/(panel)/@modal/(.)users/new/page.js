import { RouteModal } from "@/components/ui/route-modal";
import AddStaffPage from "@/app/admin/(panel)/users/new/page";

/** "Add Staff" opened from inside the panel: the same page in a pop-up over the list (full page when opened directly). */
export default function AddStaffPageModal() {
  return (
    <RouteModal title="Add Staff">
      <AddStaffPage />
    </RouteModal>
  );
}
