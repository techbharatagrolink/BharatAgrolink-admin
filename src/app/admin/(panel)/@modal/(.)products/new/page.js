import { RouteModal } from "@/components/ui/route-modal";
import NewProductPage from "@/app/admin/(panel)/products/new/page";

/** "Add Product" opened from inside the panel: the same page in a pop-up over the list (full page when opened directly). */
export default function NewProductPageModal() {
  return (
    <RouteModal title="Add Product">
      <NewProductPage />
    </RouteModal>
  );
}
