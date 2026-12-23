import { FileText, ImageIcon, Inbox, Newspaper, Phone } from "lucide-react";
import { LinkTabs } from "@/components/ui/page";

const BASE = "/admin/cms/corporate-site";

/** Tabs of Website Content > Corporate Page. */
export function CorporateTabs({ active, newEnquiries }) {
  return (
    <LinkTabs
      active={active}
      tabs={[
        { value: "images", label: "Images", href: BASE, icon: ImageIcon },
        { value: "pages", label: "Page content", href: `${BASE}/pages`, icon: FileText },
        { value: "contact", label: "Contact info", href: `${BASE}/contact`, icon: Phone },
        { value: "enquiries", label: "Enquiries", href: `${BASE}/enquiries`, icon: Inbox, count: newEnquiries || null },
        { value: "posts", label: "Blog & News", href: `${BASE}/posts`, icon: Newspaper },
      ]}
    />
  );
}
