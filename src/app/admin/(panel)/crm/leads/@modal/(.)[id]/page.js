import { Suspense } from "react";
import { checkPermission } from "@/lib/auth/session";
import { getLeadProfile } from "@/lib/services/admin/pipeline";
import { CustomerProfileModal, ProfileBody, ProfileError, ProfileSkeleton } from "@/components/admin/crm/customer-profile-modal";

/** Lead sheet row click: the customer profile in a modal over the sheet (see ../../layout.js). */
export default async function LeadProfileModalPage({ params }) {
  const { id } = await params;
  return (
    <CustomerProfileModal leadId={id}>
      <Suspense fallback={<ProfileSkeleton />}>
        <ProfileLoader id={id} />
      </Suspense>
    </CustomerProfileModal>
  );
}

async function ProfileLoader({ id }) {
  const { user, allowed } = await checkPermission("crm.leads");
  if (!allowed) return <ProfileError title="No access" message="You do not have permission to open CRM leads." />;
  let data;
  try {
    data = await getLeadProfile(id, user);
  } catch (error) {
    return <ProfileError title="Could not load the profile" message={error?.message || "The CRM service did not answer. Try again."} />;
  }
  if (!data) return <ProfileError title="Lead not found" message="This lead does not exist, or it is assigned to another executive." />;
  return <ProfileBody data={data} />;
}
