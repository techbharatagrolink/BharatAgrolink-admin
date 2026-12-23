import { ResourcePage } from "@/components/admin/resource/resource-page";
import { CorporateTabs } from "@/components/admin/cms/corporate-tabs";

export const metadata = { title: "Corporate Page · News" };

/** Corporate Page > News: the corporate.posts resource (list, "Add news" editor, publish / schedule) under the section's tabs. */
export default async function CorporateNewsPage({ searchParams }) {
  return (
    <ResourcePage resourceKey="corporate.posts" pathname="/admin/cms/corporate-site/news" searchParams={await searchParams}>
      <CorporateTabs active="news" />
    </ResourcePage>
  );
}
