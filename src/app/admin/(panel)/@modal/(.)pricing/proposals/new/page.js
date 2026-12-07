import { RouteModal } from "@/components/ui/route-modal";
import NewPricingProposalPage from "@/app/admin/(panel)/pricing/proposals/new/page";

/** "New Pricing Proposal" opened from inside the panel: the same page in a pop-up over the list (full page when opened directly). */
export default function NewPricingProposalPageModal({ searchParams }) {
  return (
    <RouteModal title="New Pricing Proposal">
      <NewPricingProposalPage searchParams={searchParams} />
    </RouteModal>
  );
}
