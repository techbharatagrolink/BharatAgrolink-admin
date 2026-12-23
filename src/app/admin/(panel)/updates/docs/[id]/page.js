import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { getReleaseDoc } from "@/lib/services/admin/release-notes";
import { ErrorState } from "@/components/ui/states";
import { DocView } from "@/components/admin/release-notes/doc-view";

export const metadata = { title: "Release note · Marketplace, App & Seller Updates" };

/** One release note or feature doc. */
export default async function UpdateDocPage({ params }) {
  const { id } = await params;
  if (!/^\d+$/.test(String(id))) notFound();
  const user = await requireAdmin();
  let doc = null;
  try {
    doc = await getReleaseDoc(user, id);
  } catch (error) {
    if (error?.status === 404) notFound();
    return <ErrorState description="Could not load this document." />;
  }
  if (!doc) notFound();
  return <DocView doc={doc} />;
}
