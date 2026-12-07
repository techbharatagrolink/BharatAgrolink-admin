import { RouteModal } from "@/components/ui/route-modal";
import CreateQuotationPage from "@/app/admin/(panel)/b2b/quotations/new/page";

/** "Create Quotation" opened from inside the panel: the same page in a pop-up over the list (full page when opened directly). */
export default function CreateQuotationPageModal({ searchParams }) {
  return (
    <RouteModal title="Create Quotation">
      <CreateQuotationPage searchParams={searchParams} />
    </RouteModal>
  );
}
