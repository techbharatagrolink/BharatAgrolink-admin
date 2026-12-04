import { coreResources } from "./core";

const { headerActions: _headerActions, ...orders } = coreResources.orders;

/** My Orders: the Manage Orders table, limited by the API to the orders assigned to the logged-in person. */
export const myOrderResources = {
  "orders.mine": {
    ...orders,
    title: "My Orders",
    description: "Orders assigned to you. Only you (and managers on Order Assignment) see them. Same table, filters and actions as Manage Orders.",
    api: "GET /api/admin/lists/my-orders",
  },
};
