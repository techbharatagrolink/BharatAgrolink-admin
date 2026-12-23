import { ResourcePage } from "@/components/admin/resource/resource-page";

export const metadata = { title: "Community Comments" };

/** Answers and replies. Ones with a link or phone number, or reported 3 times, wait for review. */
export default async function CommunityCommentsPage({ searchParams }) {
  return <ResourcePage resourceKey="community.comments" pathname="/admin/community/comments" searchParams={await searchParams} />;
}
