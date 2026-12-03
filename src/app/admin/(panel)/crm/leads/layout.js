/**
 * CRM Lead Sheet with its customer profile modal. Clicking a lead in the sheet opens /admin/crm/leads/<id> in the
 * @modal slot (intercepted route) over the sheet, so its filters, page and scroll stay as they were; Close goes back.
 * Opening that address directly (new tab, refresh) shows the full Lead Details page.
 */
export default function CrmLeadsLayout({ children, modal }) {
  return (
    <>
      {children}
      {modal}
    </>
  );
}
