import { ResourcePage } from "@/components/admin/resource/resource-page";
import { CorporateTabs } from "@/components/admin/cms/corporate-tabs";

export const metadata = { title: "Corporate Page · Blog & News" };

/** Corporate Page > Blog & News: the corporate.posts resource (list, editor, publish / schedule) under the section's tabs. */
export default async function CorporatePostsPage({ searchParams }) {
  return (
    <ResourcePage resourceKey="corporate.posts" pathname="/admin/cms/corporate-site/posts" searchParams={await searchParams}>
      <CorporateTabs active="posts" />
    </ResourcePage>
  );
}
