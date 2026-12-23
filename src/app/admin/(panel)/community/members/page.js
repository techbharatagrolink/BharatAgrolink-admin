import { ResourcePage } from "@/components/admin/resource/resource-page";

export const metadata = { title: "Community Members" };

/** Everyone who has posted or replied. Give agronomists the Expert badge and company accounts the Brand badge. */
export default async function CommunityMembersPage({ searchParams }) {
  return <ResourcePage resourceKey="community.members" pathname="/admin/community/members" searchParams={await searchParams} />;
}
