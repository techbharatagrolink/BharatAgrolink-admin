import { RouteModal } from "@/components/ui/route-modal";
import NewOrderPage from "@/app/admin/(panel)/orders/new/page";

/** "Create Manual Order" opened from inside the panel: the same page in a pop-up over the list (full page when opened directly). */
export default function NewOrderPageModal({ searchParams }) {
  return (
    <RouteModal title="Create Manual Order">
      <NewOrderPage searchParams={searchParams} />
    </RouteModal>
  );
}
