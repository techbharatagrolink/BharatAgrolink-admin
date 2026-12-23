import { ResourcePage } from "@/components/admin/resource/resource-page";

export const metadata = { title: "Community Reports" };

/** What people reported. Take the content down, or dismiss the report to bring hidden content back. */
export default async function CommunityReportsPage({ searchParams }) {
  return <ResourcePage resourceKey="community.reports" pathname="/admin/community/reports" searchParams={await searchParams} />;
}
