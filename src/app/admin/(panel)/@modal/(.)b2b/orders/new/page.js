import { RouteModal } from "@/components/ui/route-modal";
import CreateB2bOrderPage from "@/app/admin/(panel)/b2b/orders/new/page";

/** "Create B2B Order" opened from inside the panel: the same page in a pop-up over the list (full page when opened directly). */
export default function CreateB2bOrderPageModal() {
  return (
    <RouteModal title="Create B2B Order">
      <CreateB2bOrderPage />
    </RouteModal>
  );
}
