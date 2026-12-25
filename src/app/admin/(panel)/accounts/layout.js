import { PageExport } from "@/components/admin/finance/page-export";

/* Accounts section: every page gets the Export button (tables on the page → Excel / CSV). */
export default function AccountsLayout({ children }) {
  return (
    <>
      {children}
      <PageExport />
    </>
  );
}
