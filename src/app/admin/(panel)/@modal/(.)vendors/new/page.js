import { RouteModal } from "@/components/ui/route-modal";
import AddSellerPage from "@/app/admin/(panel)/vendors/new/page";

/** "Add Seller" opened from inside the panel: the same page in a pop-up over the list (full page when opened directly). */
export default function AddSellerPageModal() {
  return (
    <RouteModal title="Add Seller">
      <AddSellerPage />
    </RouteModal>
  );
}
