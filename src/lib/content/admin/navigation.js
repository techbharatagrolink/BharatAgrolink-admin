/**
 * Admin sidebar and route map.
 *
 * Sections, groups, labels and order mirror the legacy AMPL.BAadmin sidebar
 * (`admin_menus`, active rows, by menu_order). Each leaf `page` is the
 * `admin_menus.menu_link` it stands for: the sidebar shows a leaf when the
 * role grants view on that link (see lib/auth/permissions.js), the same rule
 * header.php uses. Leaves without `page` are Next-only screens; they are
 * gated by `permission` and kept in the closest PHP group.
 *
 * `permission` is the key pages check with checkPermission() and the role
 * matrix lists (lib/services/admin/live-catalog.js maps keys to PHP pages).
 * A section with `section: null` is a top-level PHP link with no header.
 */

export const navigation = [
  {
    section: "Overview",
    icon: "LayoutDashboard",
    items: [
      {
        key: "founder-dashboard",
        label: "Founder Dashboard",
        icon: "LayoutDashboard",
        children: [
          { key: "dashboard-main", label: "Overview", href: "/admin/dashboard", page: "dashboard.php", permission: "dashboard.main" },
          { key: "dashboard-business", label: "Business Dashboard", href: "/admin/dashboards/business", page: "main_dashboard.php", permission: "dashboard.business" },
          { key: "dashboard-ceo", label: "CEO Decision Matrix", href: "/admin/ceo-matrix", page: "ceo_decision_matrix.php", permission: "dashboard.ceo" },
        ],
      },
      {
        key: "biz-performance",
        label: "Business Performance",
        icon: "TrendingUp",
        children: [
          { key: "biz-sales", label: "Sales Overview", href: "/admin/dashboard#dashboard_sales_overview", page: "#dashboard_sales_overview", permission: "dashboard.main" },
          { key: "biz-orders", label: "Orders Overview", href: "/admin/dashboard#dashboard_orders_overview", page: "#dashboard_orders_overview", permission: "dashboard.main" },
          { key: "biz-shipping", label: "Shipping Overview", href: "/admin/dashboard#dashboard_logistics_overview", page: "#dashboard_logistics_overview", permission: "dashboard.main" },
          { key: "biz-products", label: "Product & Location Overview", href: "/admin/dashboard#dashboard_products_overview", page: "#dashboard_products_overview", permission: "dashboard.main" },
          { key: "biz-customers", label: "Customer & Visitor Overview", href: "/admin/dashboard#dashboard_customers_overview", page: "#dashboard_customers_overview", permission: "dashboard.main" },
          { key: "biz-payments", label: "Payment Mode Overview", href: "/admin/dashboard#dashboard_payments_overview", page: "#dashboard_payments_overview", permission: "dashboard.main" },
          { key: "biz-charts", label: "Reports & Charts Overview", href: "/admin/dashboard#dashboard_charts_overview", page: "#dashboard_charts_overview", permission: "dashboard.main" },
        ],
      },
      {
        // Behaviour Analytics (/admin/analytics API). admin_menus rows: API migration
        // 2026-11-27-102-analytics-admin-menu.sql. Every screen shares the menu link behaviour_analytics.php.
        key: "behaviour-analytics",
        label: "Behaviour Analytics",
        icon: "FileBarChart",
        children: [
          { key: "analytics-overview", label: "Behaviour Overview", href: "/admin/analytics", page: "behaviour_analytics.php", permission: "analytics", icon: "LayoutDashboard" },
          { key: "analytics-visitors", label: "Visitor Journey", href: "/admin/analytics/visitors", page: "behaviour_analytics.php", permission: "analytics", icon: "UsersRound" },
          { key: "analytics-funnel", label: "Conversion Funnel", href: "/admin/analytics/funnel", page: "behaviour_analytics.php", permission: "analytics", icon: "Target" },
          { key: "analytics-products", label: "Product Performance", href: "/admin/analytics/products", page: "behaviour_analytics.php", permission: "analytics", icon: "Package" },
          { key: "analytics-customers", label: "Customer Segments", href: "/admin/analytics/customers", page: "behaviour_analytics.php", permission: "analytics", icon: "UsersRound" },
          { key: "analytics-retention", label: "Customer Retention", href: "/admin/analytics/retention", page: "behaviour_analytics.php", permission: "analytics", icon: "History" },
          { key: "analytics-recommendations", label: "Recommendations", href: "/admin/analytics/recommendations", page: "behaviour_analytics.php", permission: "analytics", icon: "Star" },
          { key: "analytics-predictions", label: "AI Predictions", href: "/admin/analytics/predictions", page: "behaviour_analytics.php", permission: "analytics", icon: "ShieldAlert" },
          { key: "analytics-offers", label: "Welcome Offer", href: "/admin/analytics/offers", page: "behaviour_analytics.php", permission: "analytics", icon: "Gift" },
        ],
      },
      {
        key: "decision-control",
        label: "Decision & Control",
        icon: "Gauge",
        children: [
          { key: "vendors-scores", label: "Score Management", href: "/admin/vendors/scores", page: "score_management.php", permission: "vendors.scores" },
          { key: "reports", label: "Reports", href: "/admin/reports", permission: "reports" },
        ],
      },
      {
        key: "geo-data",
        label: "Geographical Data",
        icon: "MapPin",
        // Next-only screen (pincode_mapping database), open to every admin: add it to the sidebar from Menu Master with this link
        children: [{ key: "geo-pincode-mapping", label: "Pincode Mapping", href: "/admin/sales/geographical-data" }],
      },
    ],
  },
  {
    section: "Seller",
    icon: "Store",
    items: [
      {
        key: "seller-dashboard",
        label: "Seller Dashboard",
        icon: "LayoutDashboard",
        children: [{ key: "dashboard-sellers", label: "Seller Overview", href: "/admin/dashboards/sellers", page: "seller_dashboard.php", permission: "dashboard.sellers" }],
      },
      {
        key: "seller-mgmt",
        label: "Seller Management",
        icon: "Store",
        children: [
          { key: "vendors-all", label: "All Sellers", href: "/admin/vendors", page: "seller.php", permission: "vendors" },
          { key: "vendors-new", label: "Add Seller", href: "/admin/vendors/new", page: "add_seller.php", permission: "vendors.add" },
{ key: "vendors-verification", label: "Seller Approval", href: "/admin/vendors/verification", page: "seller.php?status=pending", permission: "vendors.verification", badge: "pendingVendors" },
           { key: "vendors-agreements", label: "Seller Agreements", href: "/admin/vendors/agreements", page: "seller_agreements.php", permission: "vendors.agreements" },
           { key: "vendors-reports", label: "Vendor Reports", href: "/admin/vendors/reports", permission: "vendors.reports" },
          { key: "vendors-leave", label: "Leave Requests", href: "/admin/vendors/leave-requests", page: "seller_leave_requests.php", permission: "dispatch.leaves" },
          { key: "vendors-penalties", label: "Seller Penalties", href: "/admin/vendors/penalties", page: "seller_penalties.php", permission: "dispatch.penalties" },
        ],
      },
      {
        key: "seller-catalog",
        label: "Seller Catalog",
        icon: "Package",
        children: [
          { key: "products-new", label: "Add Product", href: "/admin/products/new", page: "add_product.php", permission: "products", action: "add" },
          { key: "products-all", label: "Manage Product", href: "/admin/products", page: "manage_product.php", permission: "products" },
          { key: "products-with-services", label: "Products with Services", href: "/admin/products/with-services", permission: "products" },
          { key: "pricing-cost-config", label: "Cost & Margin Management", href: "/admin/pricing/cost-config", page: "product_cost_management.php", permission: "pricing.costConfig" },
          { key: "pricing-cost-management", label: "Cost Management", href: "/admin/pricing/cost-management", permission: "products" },
          { key: "pricing-proposals", label: "Pricing Proposals", href: "/admin/pricing/proposals", permission: "products" },
          { key: "pricing-take-rate-services", label: "Take-Rate Service Rule", href: "/admin/pricing/take-rate-services", permission: "products" },
          { key: "pricing-profitability-audit", label: "Profitability Audit", href: "/admin/pricing/profitability-audit", permission: "products" },
          { key: "pricing-order-profitability", label: "Order Profitability", href: "/admin/pricing/order-profitability", permission: "products" },
          { key: "pricing-vendor-profitability", label: "Vendor Profitability", href: "/admin/pricing/vendor-profitability", permission: "products" },
          { key: "pricing-service-revenue", label: "Service Revenue", href: "/admin/pricing/service-revenue", permission: "products" },
          { key: "products-pending", label: "Pending Products", href: "/admin/products/pending", page: "pending_products.php", permission: "products.approval", badge: "pendingProducts" },
          { key: "products-import", label: "Bulk Import / Update", href: "/admin/products/import", permission: "products.import" },
        ],
      },
      {
        // Live central inventory (/admin/stock API). admin_menus rows: migration 2026-11-12-002-inventory-admin-menu.sql.
        // Every screen shares the menu link inventory_management.php (Manage Products also grants it).
        key: "inventory-mgmt",
        label: "Inventory Management",
        icon: "Warehouse",
        children: [
          { key: "inventory-overview", label: "Inventory Overview", href: "/admin/inventory", page: "inventory_management.php", permission: "inventory", icon: "LayoutDashboard" },
          { key: "inventory-stock", label: "All Stock", href: "/admin/inventory/stock", page: "inventory_management.php", permission: "inventory", icon: "Boxes" },
          { key: "inventory-alerts", label: "Stock Alerts", href: "/admin/inventory/alerts", page: "inventory_management.php", permission: "inventory", icon: "TriangleAlert", badge: "stockAlerts" },
          { key: "inventory-history", label: "Stock History", href: "/admin/inventory/history", page: "inventory_management.php", permission: "inventory", icon: "History" },
          { key: "inventory-exceptions", label: "Short Orders & Exceptions", href: "/admin/inventory/exceptions", page: "inventory_management.php", permission: "inventory", icon: "PhoneCall", badge: "shortOrders" },
          { key: "inventory-setup", label: "Stock Not Set Up", href: "/admin/inventory/setup", page: "inventory_management.php", permission: "inventory", icon: "ClipboardList" },
          { key: "inventory-bulk", label: "Bulk Stock Update", href: "/admin/inventory/bulk", page: "inventory_management.php", permission: "inventory", icon: "FileUp" },
          { key: "inventory-activity", label: "Activity Log", href: "/admin/inventory/activity", page: "inventory_management.php", permission: "inventory", icon: "ShieldCheck" },
        ],
      },
      {
        // Standalone prepaid banner ads (/admin/monetization API). admin_menus rows: API migration
        // 2026-11-14-002-monetization-admin-menu.sql. Every screen shares the menu link monetization_center.php.
        key: "monetization-center",
        label: "Monetization Center",
        icon: "Megaphone",
        children: [
          { key: "monetization-overview", label: "Monetization Overview", href: "/admin/monetization", page: "monetization_center.php", permission: "monetization", icon: "LayoutDashboard" },
          { key: "monetization-orders", label: "Banner Orders", href: "/admin/monetization/orders", page: "monetization_center.php", permission: "monetization", icon: "ClipboardList", badge: "bannerReview" },
          { key: "monetization-packages", label: "Services & Packages", href: "/admin/monetization/packages", page: "monetization_center.php", permission: "monetization", icon: "Tags" },
          { key: "monetization-placements", label: "Placements", href: "/admin/monetization/placements", page: "monetization_center.php", permission: "monetization", icon: "LayoutTemplate" },
          { key: "monetization-payments", label: "Payments & Invoices", href: "/admin/monetization/payments", page: "monetization_center.php", permission: "monetization", icon: "Receipt" },
          { key: "monetization-analytics", label: "Ad Performance", href: "/admin/monetization/analytics", page: "monetization_center.php", permission: "monetization", icon: "TrendingUp" },
        ],
      },
      {
        key: "catalog-master",
        label: "Catalog Master",
        icon: "FolderTree",
        children: [
          { key: "catalog-categories", label: "Category", href: "/admin/catalog/categories", page: "category.php", permission: "catalog.categories" },
          { key: "catalog-brands", label: "Brand", href: "/admin/catalog/brands", page: "brand.php", permission: "catalog.brands" },
          { key: "catalog-feature-categories", label: "Feature Category", href: "/admin/catalog/feature-categories", page: "feature_category.php", permission: "catalog.featureCategories" },
          { key: "catalog-crop-menu", label: "Crop Menu", href: "/admin/catalog/crop-menu", page: "shop_topics.php", permission: "catalog.cropMenu" },
          { key: "catalog-attributes", label: "Configuration Attributes", href: "/admin/catalog/attributes", page: "manage_conf_attributes.php", permission: "catalog.attributes" },
        ],
      },
      {
        key: "product-compliance",
        label: "Product Compliance",
        icon: "BadgeCheck",
        children: [
          { key: "catalog-hsn", label: "HSN Code", href: "/admin/catalog/hsn-codes", page: "manage_hsncode.php", permission: "catalog.hsn" },
          { key: "catalog-tax", label: "Tax Class", href: "/admin/catalog/tax-classes", page: "manage_tax_class.php", permission: "catalog.tax" },
          { key: "catalog-return-policies", label: "Return Policy", href: "/admin/catalog/return-policies", page: "manage_return_policy.php", permission: "catalog.returnPolicies" },
        ],
      },
      {
        key: "pricing-margin",
        label: "Pricing & Margin",
        icon: "IndianRupee",
        children: [
          { key: "pricing-master-nrv", label: "Master NRV", href: "/admin/pricing/master-nrv", page: "add_master_nrv.php", permission: "pricing.masterNrv" },
          { key: "pricing-calculator", label: "NRV Price Calculator", href: "/admin/pricing", permission: "pricing" },
          { key: "pricing-commission", label: "Seller Commission", href: "/admin/pricing/commission", permission: "pricing.commission" },
        ],
      },
      {
        // Own section for seller services: charges (% of sale price / ₹ per unit) and requests.
        // Next-only screens: add them to the sidebar with Menu Master (Opens route).
        key: "seller-services",
        label: "Seller Services",
        icon: "Briefcase",
        children: [
          { key: "seller-service-charges", label: "Service Charges", href: "/admin/seller-services/charges", permission: "sellerServices" },
          { key: "seller-service-requests", label: "Service Requests", href: "/admin/seller-services/requests", permission: "sellerServices" },
        ],
      },
      {
        key: "packaging",
        label: "Packaging",
        icon: "Boxes",
        children: [{ key: "shipping-boxes", label: "Vendor Package Boxes", href: "/admin/shipping/package-boxes", page: "vendor_package_boxes.php", permission: "shipping.boxes" }],
      },
      {
        key: "seller-reports",
        label: "Seller Reports",
        icon: "FileBarChart",
        children: [
          { key: "dashboard-product-overview", label: "Product Dashboard", href: "/admin/dashboards/product-overview", page: "product_dashboard.php", permission: "dashboard.productOverview" },
          { key: "dashboard-products", label: "Product Management Dashboard", href: "/admin/dashboards/products", page: "product_management_dashboard.php", permission: "dashboard.products" },
        ],
      },
    ],
  },
  {
    section: "Marketing",
    icon: "Megaphone",
    items: [
      {
        key: "mktg-dashboard",
        label: "Marketing Dashboard",
        icon: "Megaphone",
        children: [
          { key: "marketing", label: "Marketing Management", href: "/admin/marketing", page: "social_media_dashboard.php", permission: "marketing" },
          { key: "marketing-products-with-services", label: "Products with Marketing Services", href: "/admin/marketing/products-with-services", permission: "products" },
        ],
      },
      {
        key: "spend-budget",
        label: "Spend & Budget",
        icon: "Wallet",
        children: [{ key: "marketing-expenses", label: "Marketing Expenses", href: "/admin/marketing/expenses", page: "marketing_expenses.php", permission: "marketing.expenses" }],
      },
      {
        key: "engagement",
        label: "Engagement",
        icon: "Users",
        children: [{ key: "marketing-engagement", label: "Engagement Panel", href: "/admin/marketing/engagement", page: "engagement_panel.php", permission: "marketing.engagement" }],
      },
      {
        key: "offers-promo",
        label: "Offers & Promotions",
        icon: "Tags",
        children: [
          { key: "customers-coupons", label: "Offer & Coupon", href: "/admin/customers/coupons", page: "coupon.php", permission: "customers.coupons" },
        ],
      },
      {
        key: "website-content",
        label: "Website Content",
        icon: "LayoutTemplate",
        children: [
          { key: "cms-home-sections", label: "Home Banner", href: "/admin/cms/home-sections", page: "newhomepage_website.php", permission: "cms" },
          { key: "cms-blogs", label: "Blogs", href: "/admin/cms/blogs", page: "blogs.php", permission: "cms" },
          { key: "cms-seo", label: "Custom Page", href: "/admin/cms/seo", page: "meta.php", permission: "cms.seo" },
          { key: "cms-pages", label: "Custom Add Pages", href: "/admin/cms/pages", page: "pages_custom.php", permission: "cms.pages" },
          { key: "cms-redirects", label: "301 URL Redirects", href: "/admin/cms/redirects", page: "redirects.php", permission: "cms.redirects" },
          { key: "cms-banners", label: "Banners", href: "/admin/cms/banners", permission: "cms" },
          { key: "cms-events", label: "Events", href: "/admin/cms/events", permission: "cms" },
          { key: "cms-faqs", label: "FAQs", href: "/admin/cms/faqs", permission: "cms" },
          { key: "cms-footer", label: "Footer Links", href: "/admin/cms/footer", permission: "cms" },
        ],
      },
      {
        // SEO & AI Command Center (/admin/seo API, task #104). admin_menus rows: API migration
        // 2026-11-20-002-seo-command-center-admin-menu.sql. Every screen shares the menu link seo_command_center.php.
        key: "seo-command-center",
        label: "SEO & AI Center",
        icon: "Target",
        children: [
          { key: "seo-overview", label: "CEO Overview", href: "/admin/seo", page: "seo_command_center.php", permission: "seo", icon: "LayoutDashboard" },
          { key: "seo-search", label: "SEO & Google", href: "/admin/seo/search", page: "seo_command_center.php", permission: "seo", icon: "TrendingUp" },
          { key: "seo-ai", label: "AI Recommendations", href: "/admin/seo/ai-visibility", page: "seo_command_center.php", permission: "seo", icon: "MessagesSquare" },
          { key: "seo-orders", label: "Orders & Revenue", href: "/admin/seo/orders", page: "seo_command_center.php", permission: "seo", icon: "ShoppingCart" },
          { key: "seo-health", label: "Website Health", href: "/admin/seo/website-health", page: "seo_command_center.php", permission: "seo", icon: "ShieldCheck" },
          { key: "seo-product-data", label: "Product Data", href: "/admin/seo/product-data", page: "seo_command_center.php", permission: "seo", icon: "Boxes" },
          { key: "seo-tasks", label: "Tasks & Team", href: "/admin/seo/tasks", page: "seo_command_center.php", permission: "seo", icon: "BadgeCheck" },
          { key: "seo-reports", label: "SEO Reports", href: "/admin/seo/reports", page: "seo_command_center.php", permission: "seo", icon: "Receipt" },
          { key: "seo-settings", label: "SEO Settings", href: "/admin/seo/settings", page: "seo_command_center.php", permission: "seo", icon: "Settings" },
        ],
      },
    ],
  },
  {
    section: "Sales",
    icon: "ShoppingCart",
    items: [
      {
        key: "sales-overview",
        label: "Sales Overview",
        icon: "LayoutDashboard",
        children: [
          { key: "dashboard-orders", label: "Sales Dashboard", href: "/admin/dashboards/orders", page: "order_management_dashboard.php", permission: "dashboard.orders" },
          // super admins and the sales team: the API adds it to their sidebar (razorpay-menu.js); no role can be granted it.
          // superAdminOnly applies only to this static fallback sidebar (when the API menu cannot load)
          { key: "sales-razorpay-payments", label: "Razorpay Payment", href: "/admin/sales/razorpay-payments", permission: "dashboard.orders", superAdminOnly: true, icon: "Wallet" },
        ],
      },
      {
        key: "b2c-sales",
        label: "B2C Sales",
        icon: "ShoppingCart",
        children: [
          { key: "orders-all", label: "B2C Orders", href: "/admin/orders", page: "manage_orders.php", permission: "orders" },
          { key: "orders-whatsapp", label: "WhatsApp Orders", href: "/admin/orders/whatsapp", page: "whatsapp_orders.php", permission: "orders.whatsapp" },
          { key: "orders-new", label: "Create Order", href: "/admin/orders/new", page: "create_order.php", permission: "orders", action: "add" },
          { key: "orders-payment-attempts", label: "Payment Attempts", href: "/admin/payment-attempts", page: "manual_payment_attempts.php", permission: "orders" },
          { key: "orders-invoices", label: "Invoices", href: "/admin/orders/invoices", permission: "orders.invoices" },
          { key: "orders-transactions", label: "Date-wise Transactions", href: "/admin/orders/transactions", permission: "orders.transactions" },
          { key: "orders-report", label: "Order Reports", href: "/admin/orders/report", page: "orders_report.php", permission: "orders.transactions" },
          { key: "orders-sr-checkout", label: "Shiprocket Checkout", href: "/admin/orders/sr-checkout", permission: "orders.srCheckout" },
          { key: "orders-insights", label: "Order Insights", href: "/admin/orders/insights", permission: "orders" },
        ],
      },
      {
        key: "b2b-sales",
        label: "B2B Sales",
        icon: "Building2",
        children: [
          { key: "b2b-dashboard", label: "B2B Dashboard", href: "/admin/b2b", page: "b2b_orders/index.php", permission: "b2b" },
          { key: "b2b-buyers", label: "Buyers", href: "/admin/b2b/buyers", page: "b2b_orders/buyers.php", permission: "b2b.buyers" },
          { key: "b2b-workspace", label: "Sales Workspace", href: "/admin/b2b/workspace", page: "b2b_orders/buyers.php", permission: "b2b.buyers" },
          { key: "b2b-rfqs", label: "RFQs", href: "/admin/b2b/rfqs", page: "b2b_orders/rfqs.php", permission: "b2b.rfqs", badge: "openRfqs" },
          { key: "b2b-procurement", label: "Procurement RFQs", href: "/admin/b2b/procurement", page: "b2b_orders/rfqs.php", permission: "b2b.rfqs" },
          { key: "b2b-quotations", label: "B2B Quotations", href: "/admin/b2b/quotations", page: "b2b_orders/b2b_quotations.php", permission: "b2b.quotations" },
          { key: "b2b-quote-new", label: "Create Quotation", href: "/admin/b2b/quotations/new", page: "b2b_orders/b2b_quotations.php", permission: "b2b.quotations", action: "add" },
          { key: "b2b-catalog", label: "Catalog / Products", href: "/admin/b2b/catalog", page: "b2b_orders/catalog.php", permission: "b2b.catalog" },
          { key: "b2b-catalog-generate", label: "Generate Catalogue", href: "/admin/b2b/catalog/generate", page: "b2b_orders/catalog.php", permission: "b2b.catalog" },
          { key: "b2b-sku-links", label: "SKU Links & Case Sizes", href: "/admin/b2b/sku-links", page: "b2b_orders/catalog.php", permission: "b2b.catalog" },
          { key: "b2b-authorizations", label: "Seller Authorizations", href: "/admin/b2b/authorizations", page: "b2b_orders/catalog.php", permission: "b2b.catalog" },
          { key: "b2b-orders", label: "B2B Orders List", href: "/admin/b2b/orders", page: "b2b_orders/b2b_order_list.php", permission: "b2b.orders" },
          { key: "b2b-approvals", label: "Approvals", href: "/admin/b2b/approvals", page: "b2b_orders/approvals.php", permission: "b2b.approvals" },
          { key: "b2b-audit-log", label: "B2B Audit Log", href: "/admin/b2b/audit-log", page: "b2b_orders/approvals.php", permission: "b2b.approvals" },
          { key: "b2b-pricing-rules", label: "Pricing Rules", href: "/admin/b2b/pricing-rules", page: "b2b_orders/approvals.php", permission: "b2b.approvals" },
          { key: "b2b-approval-tiers", label: "Approval Tiers", href: "/admin/b2b/approval-tiers", page: "b2b_orders/approvals.php", permission: "b2b.approvals" },
          { key: "b2b-pricing-rule-history", label: "Pricing Rule History", href: "/admin/b2b/pricing-rule-history", page: "b2b_orders/approvals.php", permission: "b2b.approvals" },
          { key: "b2b-policy-decisions", label: "Policy Decisions", href: "/admin/b2b/policy-decisions", page: "b2b_orders/approvals.php", permission: "b2b.approvals" },
          { key: "b2b-packing-versions", label: "Packing Versions", href: "/admin/b2b/packing-versions", page: "b2b_orders/catalog.php", permission: "b2b.catalog" },
          { key: "b2b-jobs", label: "Job Queue", href: "/admin/b2b/jobs", page: "b2b_orders/approvals.php", permission: "b2b.approvals" },
          { key: "b2b-reports", label: "B2B Reports", href: "/admin/b2b/reports", page: "b2b_orders/reports.php", permission: "b2b.reports" },
          { key: "b2b-payments", label: "Payments & Credit", href: "/admin/b2b/payments", permission: "b2b.finance" },
          { key: "b2b-receivables", label: "Receivables (Aging)", href: "/admin/b2b/receivables", permission: "b2b.finance" },
          { key: "b2b-credit-requests", label: "Credit Requests", href: "/admin/b2b/credit-requests", permission: "b2b.finance" },
          { key: "b2b-claims", label: "Returns / Claims", href: "/admin/b2b/claims", permission: "b2b.orders" },
          { key: "b2b-alerts", label: "Alerts", href: "/admin/b2b/alerts", permission: "b2b" },
        ],
      },
      {
        key: "bulk-sales",
        label: "Bulk Sales",
        icon: "Boxes",
        children: [
          { key: "bulk-dashboard", label: "Bulk Order Dashboard", href: "/admin/bulk-orders/dashboard", page: "bulk_orders/index.php", permission: "bulk.dashboard" },
          { key: "bulk-inquiries", label: "Bulk Inquiry", href: "/admin/bulk-orders", page: "bulk_orders/bulk_inquiry.php", permission: "bulk" },
          { key: "bulk-quotations", label: "Quotations", href: "/admin/bulk-orders/quotations", page: "bulk_orders/quotations.php", permission: "bulk.quotations" },
          { key: "bulk-create", label: "Create Order", href: "/admin/bulk-orders/new", page: "bulk_orders/create_order.php", permission: "bulk.create" },
          { key: "bulk-orders", label: "All Orders", href: "/admin/bulk-orders/orders", page: "bulk_orders/orders.php", permission: "bulk.orders" },
          { key: "bulk-products", label: "Products", href: "/admin/bulk-orders/products", page: "bulk_orders/products.php", permission: "bulk.products" },
          { key: "bulk-warehouses", label: "Warehouses", href: "/admin/bulk-orders/warehouses", permission: "bulk" },
        ],
      },
      {
        key: "crm-leads",
        label: "CRM & Leads",
        icon: "Contact",
        children: [
          { key: "crm-dashboard", label: "Lead Dashboard", href: "/admin/crm", page: "lead_dashboard.php", permission: "crm" },
          { key: "crm-add-lead", label: "Add Lead", href: "/admin/crm/add-lead", page: "add_lead.php", permission: "crm.addLead" },
          { key: "crm-convert", label: "Convert to Leads", href: "/admin/crm/convert", page: "manage_engagement_leads.php", permission: "crm.convert" },
          { key: "crm-agent-leads", label: "Sales Agent Leads", href: "/admin/crm/agent-leads", page: "sales_agent_leads.php", permission: "crm.agentLeads" },
          { key: "crm-legacy", label: "Manage All Leads", href: "/admin/crm/legacy-leads", page: "manager_all_leads.php", permission: "crm.legacy" },
          { key: "crm-unassigned", label: "Unassigned Leads", href: "/admin/crm/unassigned", page: "pending_leads.php", permission: "crm.unassigned" },
          { key: "crm-dead", label: "Dead Leads", href: "/admin/crm/dead", page: "dead_leads.php", permission: "crm.dead" },
          { key: "crm-leads", label: "CRM Lead Sheet", href: "/admin/crm/leads", page: "crm_leads.php", permission: "crm.leads" },
          // the API adds it to the sidebar right after the lead sheet (crm-menu.js)
          { key: "crm-agent-activity", label: "Agent Activity", href: "/admin/crm/agent-activity", permission: "crm", icon: "Users" },
          { key: "crm-tracking", label: "Customer Tracking", href: "/admin/crm/customer-tracking", page: "customer_search_tracking.php", permission: "crm.tracking" },
          { key: "crm-requested", label: "Requested Leads", href: "/admin/crm/requested", page: "report_requested_leads.php", permission: "crm.requested" },
          { key: "crm-follow-ups", label: "Follow-ups", href: "/admin/crm/follow-ups", permission: "crm.leads", badge: "dueFollowUps" },
          { key: "crm-whatsapp", label: "WhatsApp Leads", href: "/admin/crm/whatsapp", permission: "crm.whatsapp" },
          { key: "crm-circles", label: "Circle Assignment", href: "/admin/crm/circles", permission: "crm.circles" },
        ],
      },
      {
        key: "community",
        label: "Community",
        icon: "MessagesSquare",
        children: [
          { key: "community-posts", label: "Posts & Blogs", href: "/admin/community/posts", page: "community_posts.php", permission: "community.posts" },
          { key: "community-comments", label: "Comments", href: "/admin/community/comments", page: "community_comments.php", permission: "community.comments" },
          { key: "community-reports", label: "Reports", href: "/admin/community/reports", page: "community_reports.php", permission: "community.reports" },
          { key: "community-members", label: "Members & Badges", href: "/admin/community/members", page: "community_members.php", permission: "community.members" },
        ],
      },
      {
        key: "telesales",
        label: "Telesales",
        icon: "Phone",
        children: [
          { key: "crm-ai-calls", label: "AI Calling Agent", href: "/admin/crm/ai-calls", page: "vapi_calls.php", permission: "crm.aiCalls" },
          // AI Calling Agent service (own database; reads the CRM read-only). Menu Master row link: /admin/crm/ai-agent
          { key: "crm-ai-agent", label: "AI Sales Calls", href: "/admin/crm/ai-agent", page: "/admin/crm/ai-agent", permission: "crm.aiAgent" },
          { key: "crm-call-audit", label: "AI Call Audit", href: "/admin/crm/call-audit", permission: "crm.callAudit" },
        ],
      },
      {
        key: "target-performance",
        label: "Target & Performance",
        icon: "Target",
        children: [
          { key: "sales-dashboard", label: "Sales Target Management", href: "/admin/sales", page: "sales_target_management.php", permission: "sales" },
          { key: "sales-my-performance", label: "My Sales Performance", href: "/admin/sales/my-performance", page: "my_sales_performance.php", permission: "sales.myPerformance" },
          { key: "sales-team-performance", label: "Team Performance", href: "/admin/sales/team-performance", page: "sales_performance_report.php", permission: "sales.teamPerformance" },
          { key: "sales-targets", label: "Targets", href: "/admin/sales/targets", permission: "sales.targets" },
          { key: "sales-salary", label: "Salary Structure", href: "/admin/sales/salary", permission: "sales.salary" },
          { key: "sales-achievements", label: "Achievements", href: "/admin/sales/achievements", permission: "sales.targets" },
          { key: "sales-payouts", label: "Sales Payouts", href: "/admin/sales/payouts", permission: "sales.payouts" },
          { key: "sales-prepaid", label: "Prepaid Incentive Setup", href: "/admin/sales/prepaid-incentive", permission: "sales.salary" },
        ],
      },
    ],
  },
  {
    section: "Operation",
    icon: "Truck",
    items: [
      {
        key: "ops-control",
        label: "Operations Control",
        icon: "RadioTower",
        children: [
          { key: "ops-team-dashboard", label: "Operations Dashboard", href: "/admin/operations/team", page: "operations_team/dashboard.php", permission: "operations.team" },
          { key: "ops-command", label: "Operations Center", href: "/admin/operations", page: "operations_center/index.php", permission: "operations.center" },
          { key: "ops-team-setup", label: "Setup", href: "/admin/operations/team/setup", page: "operations_team/setup.php", permission: "operations.setup" },
          { key: "ops-orders", label: "Manage Orders", href: "/admin/orders", page: "manage_orders.php", permission: "orders" },
          { key: "ops-dispatch-control", label: "Dispatch Control", href: "/admin/dispatch-control", page: "dispatch_control.php", permission: "dispatch.control" },
          { key: "ops-ndr", label: "NDR & Escalations", href: "/admin/operations/ndr", permission: "operations.center", badge: "openEscalations" },
          { key: "ops-recordings", label: "Call Recordings", href: "/admin/operations/recordings", permission: "operations.center" },
          { key: "ops-rules", label: "Rules & SLA", href: "/admin/operations/rules", permission: "operations.rules" },
        ],
      },
      {
        key: "shipments",
        label: "Shipments",
        icon: "Truck",
        children: [
          { key: "shipping-shipments", label: "Shiprocket Orders", href: "/admin/shipping", page: "shiprocket_orders_report.php", permission: "shipping", badge: "pendingShipments" },
          { key: "shipping-delhivery", label: "Delivery Orders", href: "/admin/shipping/delhivery", page: "shipment_order_delhivery.php", permission: "shipping.delhivery" },
          { key: "shipping-self", label: "Self-Shipping", href: "/admin/self-shipping", page: "self_shipping.php", permission: "dispatch.selfShip" },
          { key: "shipping-charges-sync", label: "Courier Charges Sync", href: "/admin/shipping/charges-sync", permission: "shipping" },
          { key: "shipping-weight", label: "Weight Discrepancy", href: "/admin/shipping/weight-discrepancy", page: "weight_discrapancy.php", permission: "shipping.weight" },
          { key: "returns-all", label: "Return Shipments", href: "/admin/returns", page: "manage_returns.php", permission: "returns", badge: "pendingReturns" },
          { key: "orders-delivered", label: "Master Delivered Orders", href: "/admin/orders/delivered", page: "master_delivered_orders.php", permission: "orders.delivered" },
          { key: "returns-rto", label: "RTO Ledger", href: "/admin/rto", permission: "rto" },
          { key: "orders-rto-analysis", label: "RTO Analysis", href: "/admin/orders/insights#rto-analysis", permission: "orders" },
          { key: "returns-reasons", label: "Return Reasons", href: "/admin/returns/reasons", permission: "returns" },
        ],
      },
      {
        key: "courier-serviceability",
        label: "Courier & Serviceability",
        icon: "MapPin",
        children: [
          { key: "shipping-pincodes", label: "Shiprocket Serviceability", href: "/admin/shipping/pincodes", page: "courier_serviceability.php", permission: "shipping.pincodes" },
          { key: "shipping-delhivery-pincodes", label: "Delivery Serviceability", href: "/admin/shipping/delhivery-serviceability", page: "servicebilty_delhivery.php", permission: "shipping.delhiveryPincodes" },
          { key: "shipping-courier-slabs", label: "Courier Cost Slab", href: "/admin/shipping/courier-slabs", page: "courier_cost_slab_master.php", permission: "shipping.rates" },
          { key: "shipping-other-charges", label: "Other Charges", href: "/admin/shipping/other-charges", permission: "shipping.rates" },
        ],
      },
      {
        key: "pickup",
        label: "Pickup",
        icon: "Package",
        children: [
          { key: "shipping-pickup-addresses", label: "Pickup Addresses", href: "/admin/shipping/pickup-addresses", page: "pickup_addresses.php", permission: "shipping.pickupAddresses" },
          { key: "shipping-pickup-requests", label: "Pickup Update", href: "/admin/shipping/pickup-requests", page: "manage_pickup_requests.php", permission: "shipping.pickupRequests" },
        ],
      },
      {
        key: "b2b-ops",
        label: "B2B Operations",
        icon: "Building2",
        children: [
          { key: "b2b-ops-queue", label: "Operations Queue", href: "/admin/b2b/ops-queue", page: "b2b_orders/ops_queue.php", permission: "b2b.opsQueue" },
          { key: "b2b-logistics", label: "B2B Logistics", href: "/admin/b2b/logistics", page: "b2b_orders/logistics.php", permission: "b2b.logistics" },
        ],
      },
      {
        key: "bulk-ops",
        label: "Bulk Operations",
        icon: "Boxes",
        children: [{ key: "bulk-shipments", label: "Bulk Shipments", href: "/admin/bulk-orders/shipments", page: "bulk_orders/shipments.php", permission: "bulk.shipments" }],
      },
      {
        key: "delivery-intel",
        label: "Delivery Intelligence",
        icon: "MapPin",
        children: [{ key: "delivery-intel-hubs", label: "Hub & Distance Map", href: "/admin/operations/delivery-intelligence", page: "delivery_intelligence.php", permission: "operations.deliveryIntel" }],
      },
      {
        key: "ops-reports",
        label: "Operations Reports",
        icon: "FileBarChart",
        children: [
          { key: "ops-team-overall", label: "Overall Report", href: "/admin/operations/team/overall", page: "operations_team/overall_report.php", permission: "operations.overall" },
          { key: "ops-team-agents", label: "Agent Report", href: "/admin/operations/team/agents", page: "operations_team/agent_report.php", permission: "operations.team" },
          { key: "ops-accountability", label: "Accountability", href: "/admin/accountability", page: "dispatch_accountability.php", permission: "dispatch.report" },
          { key: "dashboard-logistics", label: "Logistics Operations Dashboard", href: "/admin/dashboards/logistics", page: "logistics_operations_dashboard.php", permission: "dashboard.logistics" },
        ],
      },
    ],
  },
  {
    section: "Tech",
    icon: "Cpu",
    items: [
      {
        key: "tech-settings",
        label: "Technical Settings",
        icon: "Cpu",
        sensitive: true,
        children: [
          { key: "settings-scripts", label: "Script Settings", href: "/admin/settings/scripts", page: "script_settings.php", permission: "settings.scripts" },
          { key: "settings-smtp", label: "SMTP Settings", href: "/admin/settings/smtp", page: "smtp_settings.php", permission: "settings" },
          { key: "settings-sms", label: "SMS Settings", href: "/admin/settings/sms", page: "sms_settings.php", permission: "settings" },
          { key: "settings-integrations", label: "Integrations", href: "/admin/settings/integrations", permission: "settings" },
        ],
      },
      // Tech > Marketplace, App & Seller Updates (/admin/release-notes API). admin_menus row: API migration
      // 2026-12-14-102-release-notes-menu.sql. Everyone can also open it from the top-bar megaphone.
      { key: "release-notes", label: "Marketplace, App & Seller Updates", href: "/admin/updates", page: "release_notes.php", icon: "Megaphone" },
    ],
  },
  {
    section: "Finance",
    icon: "TrendingUp",
    items: [
      {
        key: "finance-dashboard",
        label: "Finance Dashboard",
        icon: "Landmark",
        sensitive: true,
        children: [{ key: "finance-pnl", label: "Finance Dashboard", href: "/admin/finance", page: "finance.php", permission: "finance" }],
      },
      {
        key: "rev-profit",
        label: "Revenue & Profitability",
        icon: "TrendingUp",
        sensitive: true,
        children: [
          { key: "finance-gmv-booked", label: "Booked GMV", href: "/admin/finance#gmv_booked", page: "finance.php#gmv_booked", permission: "finance" },
          { key: "finance-gmv-delivered", label: "Delivered GMV", href: "/admin/finance#gmv_delivered", page: "finance.php#gmv_delivered", permission: "finance" },
          { key: "finance-platform-revenue", label: "Platform Revenue / Take Rate", href: "/admin/finance#platform_revenue", page: "finance.php#platform_revenue", permission: "finance" },
          { key: "finance-cm-margin", label: "Contribution Margin / CM %", href: "/admin/finance#cm_margin", page: "finance.php#cm_margin", permission: "finance" },
          { key: "finance-net-profit", label: "Fixed Cost / Net Profit", href: "/admin/finance#net_profit", page: "finance.php#net_profit", permission: "finance" },
        ],
      },
      {
        key: "expenses",
        label: "Expenses",
        icon: "Receipt",
        children: [
          { key: "finance-fixed-expenses", label: "Fixed Expenses", href: "/admin/finance/fixed-expenses", page: "fixed_expenses.php", permission: "finance.expenses" },
          { key: "finance-expense-limits", label: "Expense Limit Dashboard", href: "/admin/finance/expense-limits", page: "expense_limit_dashboard.php", permission: "finance.expenses" },
        ],
      },
      {
        key: "seller-settlement",
        label: "Seller Settlement",
        icon: "Wallet",
        sensitive: true,
        children: [
          { key: "payouts-cycles", label: "Payout Vendor", href: "/admin/payouts", page: "payout_new.php", permission: "payouts" },
          { key: "finance-shipping-recon", label: "Shipping Reconciliation", href: "/admin/finance/shipping-reconciliation", page: "shipping_reconciliation.php", permission: "dispatch.recon" },
          { key: "finance-hold-ledger", label: "Hold Ledger", href: "/admin/finance/hold-ledger", page: "hold_ledger.php", permission: "finance.holdLedger" },
          { key: "b2b-settlements", label: "B2B Settlements", href: "/admin/b2b/settlements", page: "b2b_orders/settlements.php", permission: "b2b.finance" },
          { key: "payouts-items", label: "Payout Items", href: "/admin/payouts/items", permission: "payouts" },
          { key: "payouts-sync", label: "Payout Items Sync", href: "/admin/payouts/sync", permission: "payouts" },
          { key: "payouts-access", label: "Payout Access Settings", href: "/admin/payouts/access", permission: "payouts.access" },
          { key: "payouts-legacy", label: "Legacy Payments", href: "/admin/payouts/legacy", permission: "payouts" },
        ],
      },
      {
        key: "payment-refund",
        label: "Payment & Refund",
        icon: "Undo2",
        children: [{ key: "returns-refunds", label: "Refund Return Report", href: "/admin/refunds", page: "returns_refunds_report.php", permission: "refunds" }],
      },
      {
        key: "accts-reports",
        label: "Accounts & Reports",
        icon: "FileBarChart",
        sensitive: true,
        children: [
          { key: "dashboard-finance", label: "Finance Payout Dashboard", href: "/admin/dashboards/finance", page: "finance_payout_dashboard.php", permission: "dashboard.finance" },
          { key: "finance-ledger", label: "Ledger Management", href: "/admin/finance/ledger", permission: "finance.ledger" },
          { key: "finance-cod", label: "COD Reconciliation", href: "/admin/finance/cod", permission: "finance" },
          { key: "finance-gst", label: "GST & TCS", href: "/admin/finance/gst", permission: "finance.tax" },
          { key: "finance-wallet", label: "Wallet Withdrawals", href: "/admin/finance/wallet-withdrawals", permission: "finance.wallet" },
        ],
      },
      {
        key: "fin-risk",
        label: "Risk",
        icon: "ShieldAlert",
        children: [{ key: "finance-fraud", label: "Fraud Analysis Dashboard", href: "/admin/finance/fraud", page: "fraud_analysis_dashboard.php", permission: "finance.fraud" }],
      },
    ],
  },
  {
    // Our own double-entry books (task #140), laid out like Zoho Books. Every screen sits on menu link finance_ledger.php.
    section: "Accounts",
    icon: "BookOpen",
    items: [
      { key: "accounts-home", label: "Home", icon: "LayoutDashboard", href: "/admin/accounts", page: "finance_ledger.php", permission: "finance.books" },
      { key: "accounts-items", label: "Items", icon: "Package", href: "/admin/accounts/items", page: "finance_ledger.php", permission: "finance.books" },
      {
        key: "accounts-banking",
        label: "Banking",
        icon: "Landmark",
        sensitive: true,
        children: [
          { key: "books-banking", label: "Bank Accounts", href: "/admin/accounts/banking", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-bank-rules", label: "Bank Rules", href: "/admin/accounts/banking/rules", page: "finance_ledger.php", permission: "finance.books" },
        ],
      },
      {
        key: "accounts-sales",
        label: "Sales",
        icon: "Receipt",
        sensitive: true,
        children: [
          { key: "books-customers", label: "Customers", href: "/admin/accounts/sales/customers", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-invoices", label: "Invoices", href: "/admin/accounts/sales/invoices", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-payments-received", label: "Payments Received", href: "/admin/accounts/sales/payments", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-credit-notes", label: "Credit Notes", href: "/admin/accounts/sales/credit-notes", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-seller-statements", label: "Seller Statements", href: "/admin/accounts/sales/sellers", page: "finance_ledger.php", permission: "finance.books" },
        ],
      },
      {
        key: "accounts-purchases",
        label: "Purchases",
        icon: "ShoppingCart",
        sensitive: true,
        children: [
          { key: "books-vendors", label: "Providers", href: "/admin/accounts/purchases/vendors", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-expenses", label: "Expenses", href: "/admin/accounts/purchases/expenses", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-bills", label: "Bills", href: "/admin/accounts/purchases/bills", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-payments-made", label: "Payments Made", href: "/admin/accounts/purchases/payments", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-vendor-credits", label: "Vendor Credits", href: "/admin/accounts/purchases/vendor-credits", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-recurring", label: "Recurring Bills / Expenses", href: "/admin/accounts/purchases/recurring", page: "finance_ledger.php", permission: "finance.books" },
        ],
      },
      {
        key: "accounts-accountant",
        label: "Accountant",
        icon: "BookOpen",
        sensitive: true,
        children: [
          { key: "books-accounts", label: "Chart of Accounts", href: "/admin/accounts/chart-of-accounts", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-journals", label: "Journals", href: "/admin/accounts/journals", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-manual-journals", label: "Manual Journals", href: "/admin/accounts/manual-journals", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-vouchers", label: "Vouchers", href: "/admin/accounts/vouchers", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-manager-ledger", label: "Employee Reimbursements", href: "/admin/accounts/manager-ledger", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-wallet-ledger", label: "Wallet Ledger", href: "/admin/accounts/wallet-ledger", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-settings", label: "Transaction Locking", href: "/admin/accounts/settings", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-templates", label: "PDF Templates", href: "/admin/accounts/settings/templates", page: "finance_ledger.php", permission: "finance.books" },
        ],
      },
      {
        key: "accounts-reports",
        label: "Reports",
        icon: "FileBarChart",
        sensitive: true,
        children: [
          { key: "books-reports-center", label: "Reports Center", href: "/admin/accounts/reports", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-profit-loss", label: "Profit and Loss", href: "/admin/accounts/reports/profit-and-loss", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-balance-sheet", label: "Balance Sheet", href: "/admin/accounts/reports/balance-sheet", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-cash-flow", label: "Cash Flow", href: "/admin/accounts/reports/cash-flow", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-gst-summary", label: "GST Summary", href: "/admin/accounts/reports/gst-summary", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-gstr-1", label: "GSTR-1", href: "/admin/accounts/reports/gstr-1", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-gstr-3b", label: "GSTR-3B", href: "/admin/accounts/reports/gstr-3b", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-gstr-2b", label: "GSTR-2B Reconciliation", href: "/admin/accounts/reports/gstr-2b", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-trial-balance", label: "Trial Balance", href: "/admin/accounts/trial-balance", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-general-ledger", label: "General Ledger", href: "/admin/accounts/general-ledger", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-day-book", label: "Day Book", href: "/admin/accounts/reports/day-book", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-ar-aging", label: "AR Aging Summary", href: "/admin/accounts/reports/ar-aging", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-ap-aging", label: "AP Aging Summary", href: "/admin/accounts/reports/ap-aging", page: "finance_ledger.php", permission: "finance.books" },
          { key: "books-expenses-category", label: "Expenses by Category", href: "/admin/accounts/reports/expenses-by-category", page: "finance_ledger.php", permission: "finance.books" },
        ],
      },
    ],
  },
  {
    section: null,
    items: [{ key: "hiring-applications", label: "Job Applications", icon: "Briefcase", href: "/admin/hiring/applications", page: "vacancy_applications.php", permission: "hiring.applications" }],
  },
  {
    section: "Support",
    icon: "LifeBuoy",
    items: [
      {
        key: "support-dashboard",
        label: "Support Dashboard",
        icon: "LifeBuoy",
        children: [
          { key: "support-tickets", label: "Helpdesk / Support", href: "/admin/support", page: "support/admin_dashboard.php", permission: "support", badge: "openTickets" },
          { key: "support-sla", label: "Departments & SLA", href: "/admin/support/sla", permission: "support.settings" },
        ],
      },
      {
        key: "communication",
        label: "Communication",
        icon: "MessagesSquare",
        children: [{ key: "support-chat-logs", label: "Chatbot Logs", href: "/admin/support/chat-logs", page: "chat_logs.php", permission: "support.chatLogs" }],
      },
      {
        key: "requests",
        label: "Requests",
        icon: "ClipboardList",
        children: [{ key: "support-requirements", label: "Requirement Requests", href: "/admin/support/requirements", page: "requirement_requests.php", permission: "support.requirements" }],
      },
      {
        key: "reviews",
        label: "Reviews",
        icon: "Star",
        children: [
          { key: "customers-pending-reviews", label: "Pending Reviews", href: "/admin/customers/reviews/pending", page: "product_review.php", permission: "customers.pendingReviews" },
          { key: "customers-reviews", label: "Manage Reviews", href: "/admin/customers/reviews", page: "manage_review.php", permission: "customers.reviews" },
        ],
      },
    ],
  },
  {
    section: "Admin",
    icon: "Settings",
    items: [
      {
        key: "user-staff",
        label: "User & Staff",
        icon: "Users",
        children: [
          { key: "customers-all", label: "Manage All User", href: "/admin/customers", page: "app-user.php", permission: "customers" },
          { key: "users-new", label: "Add Staff", href: "/admin/users/new", page: "add-staff.php", permission: "users.add" },
          { key: "access-users", label: "Staff User", href: "/admin/users", page: "manage-staff.php", permission: "users" },
        ],
      },
      {
        key: "roles-permissions",
        label: "Roles & Permissions",
        icon: "ShieldCheck",
        sensitive: true,
        children: [
          { key: "access-roles", label: "Manage Role", href: "/admin/roles", page: "manage-role.php", permission: "roles" },
          { key: "access-menus", label: "Menu Master", href: "/admin/roles/menus", page: "menu-master.php", permission: "roles.menus" },
          { key: "access-audit", label: "Audit Log", href: "/admin/audit", permission: "audit" },
        ],
      },
      {
        key: "business-rules",
        label: "Business Rules",
        icon: "Settings",
        children: [
          { key: "masters-reject-reasons", label: "Manage Reject Reason", href: "/admin/masters/reject-reasons", page: "reject-reason.php", permission: "masters" },
          { key: "shipping-slabs", label: "Manage Shipping Slabs", href: "/admin/shipping/slabs", page: "manage_shipping_slabs.php", permission: "shipping.rates" },
          { key: "shipping-min-order", label: "Manage Minimum Order", href: "/admin/shipping/minimums#minimum-order", page: "manage_minimum_order.php", permission: "shipping.rules" },
          { key: "shipping-min-cod", label: "Manage Minimum COD", href: "/admin/shipping/minimums#minimum-cod", page: "manage_minimum_cod.php", permission: "shipping.rules" },
          { key: "shipping-cod-rules", label: "Manage COD State Rule", href: "/admin/shipping/cod-rules", page: "manage_cod_state_rule.php", permission: "shipping.rules" },
        ],
      },
      {
        key: "general-settings",
        label: "General Settings",
        icon: "Settings",
        sensitive: true,
        children: [
          { key: "settings-system", label: "General Settings", href: "/admin/settings", page: "system_settings.php", permission: "settings" },
          { key: "settings-languages", label: "Language Settings", href: "/admin/settings/languages", page: "language_settings.php", permission: "settings" },
          { key: "masters-currency", label: "Currency Settings", href: "/admin/masters/currency", page: "currency_settings.php", permission: "masters" },
          { key: "masters-geography", label: "Country / State / City", href: "/admin/masters/geography", permission: "masters" },
        ],
      },
      {
        key: "templates",
        label: "Templates",
        icon: "Mail",
        children: [{ key: "settings-email-templates", label: "Email Template", href: "/admin/settings/email-templates", page: "email_template.php", permission: "settings" }],
      },
      {
        key: "ui-website-settings",
        label: "UI / Website Settings",
        icon: "LayoutTemplate",
        children: [{ key: "settings-login-modal", label: "Login Modal", href: "/admin/settings/login-modal", page: "signup_modal_settings.php", permission: "settings.loginModal" }],
      },
    ],
  },
  {
    // Everything that only runs in the BAL mobile app, in one place. Same pages, permissions and menu
    // links as before; they used to sit under Website Content, Offers & Promotions and General Settings.
    section: "Mobile App",
    icon: "Smartphone",
    items: [
      { key: "cms-notifications", label: "Push Notifications", icon: "Bell", href: "/admin/cms/notifications", permission: "cms.notifications" },
      { key: "marketing-quiz", label: "Krishi Quiz Questions", icon: "ListChecks", href: "/admin/marketing/quiz-questions", page: "coin_quiz_questions.php", permission: "marketing.quiz" },
      // Next-only screen (no admin_menus row): app update popup and maintenance switches.
      { key: "settings-mobile-app", label: "App Update & Maintenance", icon: "RefreshCw", href: "/admin/settings/mobile-app", permission: "settings" },
    ],
  },
  {
    section: "Corporate Page",
    icon: "Building2",
    items: [
      { key: "corporate-images", label: "Images", href: "/admin/cms/corporate-site", icon: "LayoutTemplate", permission: "cms" },
      { key: "corporate-pages", label: "Page content", href: "/admin/cms/corporate-site/pages", icon: "FileText", permission: "cms" },
      { key: "corporate-contact", label: "Contact info", href: "/admin/cms/corporate-site/contact", icon: "Phone", permission: "cms" },
      { key: "corporate-enquiries", label: "Enquiries", href: "/admin/cms/corporate-site/enquiries", icon: "Mail", permission: "cms" },
      { key: "corporate-news", label: "News", href: "/admin/cms/corporate-site/news", icon: "Newspaper", permission: "cms" },
    ],
  },
  {
    section: null,
    items: [{ key: "hiring-vacancies", label: "Hiring Vacancies", icon: "Briefcase", href: "/admin/hiring/vacancies", page: "vacancies.php", permission: "hiring.vacancies" }],
  },
  {
    section: "Help",
    icon: "CircleHelp",
    items: [
      { key: "help-manual", label: "User Manual", icon: "BookOpen", href: "/admin/help/manual" },
      { key: "help", label: "Help & Guide", icon: "CircleHelp", href: "/admin/help" },
    ],
  },
];

/** Routes not shown in the sidebar but needing a breadcrumb label. */
export const hiddenRoutes = [
  // Deleted Staff Log: a section of the Staff User page (its "Deleted staff log" tab), not a sidebar item
  { pattern: /^\/admin\/users\/deleted$/, label: "Deleted Staff Log", parent: "/admin/users" },
  // Marketplace, App & Seller Updates: opened from the megaphone in the top bar, open to every admin (no menu permission)
  // "My Orders" left the sidebar (Manage Orders took its place); the page stays, reached from the Command Center / Team Dashboard.
  { pattern: /^\/admin\/operations\/team\/assignments$/, label: "Order Assignment", parent: "/admin/operations/team" },
  { pattern: /^\/admin\/orders\/sales-pitch-not-taken$/, label: "Sales Pitch Not Taken", parent: "/admin/orders" },
  { pattern: /^\/admin\/orders\/marketing-not-taken$/, label: "Marketing Not Taken", parent: "/admin/orders" },
  { pattern: /^\/admin\/orders\/[^/]+$/, label: "Order Details", parent: "/admin/orders" },
  { pattern: /^\/admin\/products\/[^/]+$/, label: "Product Details", parent: "/admin/products" },
  { pattern: /^\/admin\/inventory\/stock\/[^/]+$/, label: "Stock Item", parent: "/admin/inventory/stock" },
  { pattern: /^\/admin\/vendors\/[^/]+\/bank$/, label: "Bank Details", parent: "/admin/vendors" },
  { pattern: /^\/admin\/vendors\/[^/]+$/, label: "Vendor Details", parent: "/admin/vendors" },
  { pattern: /^\/admin\/customers\/[^/]+$/, label: "Customer Details", parent: "/admin/customers" },
  { pattern: /^\/admin\/returns\/[^/]+$/, label: "Return Details", parent: "/admin/returns" },
  { pattern: /^\/admin\/payouts\/[^/]+$/, label: "Payout Details", parent: "/admin/payouts" },
  { pattern: /^\/admin\/support\/[^/]+$/, label: "Ticket Details", parent: "/admin/support" },
  { pattern: /^\/admin\/crm\/leads\/[^/]+$/, label: "Lead Details", parent: "/admin/crm/leads" },
  { pattern: /^\/admin\/b2b\/buyers\/[^/]+$/, label: "Buyer 360", parent: "/admin/b2b/buyers" },
  { pattern: /^\/admin\/b2b\/orders\/new$/, label: "Create B2B Order", parent: "/admin/b2b/orders" },
  { pattern: /^\/admin\/b2b\/orders\/[^/]+$/, label: "B2B Order Details", parent: "/admin/b2b/orders" },
  { pattern: /^\/admin\/roles\/[^/]+$/, label: "Edit Role", parent: "/admin/roles" },
  { pattern: /^\/admin\/account$/, label: "My Account" },
];

const pathOf = (href) => (href || "").split(/[?#]/)[0];

export function flattenNavigation(tree = navigation) {
  const rows = [];
  for (const section of tree) {
    for (const item of section.items) {
      if (item.href) rows.push({ ...item, section: section.section, group: null });
      for (const child of item.children || []) {
        rows.push({ ...child, section: section.section, group: item });
      }
    }
  }
  return rows;
}

export function findNavItem(pathname) {
  const leaves = flattenNavigation().filter((item) => item.href);
  const exact = leaves.find((item) => pathOf(item.href) === pathname);
  if (exact) return exact;
  return leaves
    .filter((item) => pathname.startsWith(`${pathOf(item.href)}/`))
    .sort((a, b) => pathOf(b.href).length - pathOf(a.href).length)[0];
}

/** A sidebar group has no page of its own: its crumb carries the group's pages (`pages`) to pick from. */
const groupCrumb = (group) => ({ label: group.label, pages: group.children.map(({ label, href }) => ({ label, href })) });

export function getBreadcrumbs(pathname) {
  const crumbs = [{ label: "Admin", href: "/admin/dashboard" }];
  const exact = flattenNavigation().find((item) => item.href && pathOf(item.href) === pathname);
  if (exact) {
    if (exact.group) crumbs.push(groupCrumb(exact.group));
    crumbs.push({ label: exact.label, href: pathOf(exact.href) });
    return crumbs;
  }
  const hidden = hiddenRoutes.find((route) => route.pattern.test(pathname));
  if (hidden) {
    const parent = hidden.parent && flattenNavigation().find((item) => item.href === hidden.parent);
    if (parent?.group) crumbs.push(groupCrumb(parent.group));
    if (parent) crumbs.push({ label: parent.label, href: parent.href });
    crumbs.push({ label: hidden.label });
    return crumbs;
  }
  const nearest = findNavItem(pathname);
  if (nearest) {
    if (nearest.group) crumbs.push(groupCrumb(nearest.group));
    crumbs.push({ label: nearest.label, href: pathOf(nearest.href) });
  }
  return crumbs;
}

/** Every distinct permission key, in sidebar order (drives the role matrix). */
export function getPermissionCatalog() {
  const seen = new Map();
  for (const section of navigation) {
    for (const item of section.items) {
      const leaves = item.children || [item];
      for (const leaf of leaves) {
        if (!leaf.permission || seen.has(leaf.permission)) continue;
        seen.set(leaf.permission, {
          key: leaf.permission,
          label: leaf.action ? item.label : leaf.label,
          group: item.children ? item.label : section.section || leaf.label,
          section: section.section || leaf.label,
          sensitive: Boolean(item.sensitive),
        });
      }
    }
  }
  return [...seen.values()];
}
