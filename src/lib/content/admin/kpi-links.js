/**
 * Team Dashboard KPI -> the existing page that shows the records behind it (operations_kpi_targets.metric_code).
 * Used by the "Team KPI targets" card and the "KPI health" table so every KPI opens its list.
 */
export const KPI_LINKS = {
  confirmation_pct: "/admin/operations/team/assignments",
  verification_pct: "/admin/operations/team/assignments",
  dispatch_24h_pct: "/admin/operations/team/assignments?slaState=Breached",
  dispatch_48h_pct: "/admin/operations/team/assignments?slaState=Breached",
  edd_accuracy_pct: "/admin/orders?status=In%20Transit",
  ofd_success_pct: "/admin/orders?status=Out%20for%20Delivery",
  ndr_resolution_pct: "/admin/operations/ndr",
  rto_pct: "/admin/orders?status=RTO",
  // Orders not processed yet (no shipment booked) / booked but not yet picked up.
  same_day_process_pct: "/admin/orders?status=Pending",
  booked_4h_pct: "/admin/operations/team?alert=booking#alerts",
  agreement_signed_pct: "/admin/vendors/agreements?status=pending",
  pickup_1h_pct: "/admin/orders?status=Pickup",
  delivery_call_24h_pct: "/admin/orders?status=Delivered",
  kyc_approval_24h_pct: "/admin/vendors?kyc=Pending",
  ticket_resolution_pct: "/admin/support",
  stock_in_stock_pct: "/admin/inventory/stock?status=OUT_OF_STOCK",
};

export const kpiHref = (k) => KPI_LINKS[k?.code ?? k?.id] ?? null;
