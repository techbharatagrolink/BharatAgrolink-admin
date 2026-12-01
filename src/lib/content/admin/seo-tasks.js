/*
 * SEO & AI Command Center tasks (task #104): option lists shared by the server-rendered Tasks page
 * and the client task editor. Kept out of the "use client" editor so a server component gets the
 * real arrays (a value imported from a client module is only a client reference on the server).
 */

export const STATUS_OPTIONS = [
  { value: "PENDING", label: "Pending" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "BLOCKED", label: "Blocked" },
  { value: "COMPLETED", label: "Completed" },
];

export const PRIORITY_OPTIONS = ["CRITICAL", "HIGH", "MEDIUM", "LOW"].map((v) => ({ value: v, label: v.charAt(0) + v.slice(1).toLowerCase() }));

export const MODULE_OPTIONS = [
  { value: "website_health", label: "Website Health" },
  { value: "product_data", label: "Product Data" },
  { value: "seo_google", label: "SEO & Google" },
  { value: "ai_visibility", label: "AI Recommendations" },
  { value: "orders_revenue", label: "Orders & Revenue" },
  { value: "content", label: "Content" },
  { value: "other", label: "Other" },
];
