import { checkPermission } from "@/lib/auth/session";
import { getMapKey } from "@/lib/services/admin/delivery-intel";
import { PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { DeliveryIntel } from "@/components/admin/delivery-intel/delivery-intel";

export const metadata = { title: "Hub & Distance Map" };

export default async function DeliveryIntelligencePage() {
  const { user, allowed } = await checkPermission("operations.deliveryIntel");
  const header = <PageHeader title="Hub & Distance Map" description="Delhivery hubs near a customer or seller, by road, and what Delhivery offers at the PIN." />;
  if (!allowed) return (<>{header}<PermissionDenied module="delivery intelligence" /></>);
  return (
    <>
      {header}
      <DeliveryIntel mapKey={await getMapKey(user)} />
    </>
  );
}
