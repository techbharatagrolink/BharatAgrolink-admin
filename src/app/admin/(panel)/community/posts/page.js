import { ResourcePage } from "@/components/admin/resource/resource-page";

export const metadata = { title: "Community Posts" };

/** Questions, posts and blogs from the app. Blogs and posts with a link or phone number wait here for approval; posts reported 3 times are hidden until you decide. */
export default async function CommunityPostsPage({ searchParams }) {
  return <ResourcePage resourceKey="community.posts" pathname="/admin/community/posts" searchParams={await searchParams} />;
}
