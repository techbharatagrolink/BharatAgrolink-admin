"use client";

import { createContext, useContext } from "react";
import { can, canExport, canExportOrderReport } from "@/lib/auth/permissions";

const AdminUserContext = createContext(null);

/** The signed-in admin (toClientUser snapshot) for client components below the admin shell. */
export function AdminUserProvider({ user, children }) {
  return <AdminUserContext.Provider value={user ?? null}>{children}</AdminUserContext.Provider>;
}

export function useAdminUser() {
  return useContext(AdminUserContext);
}

/** Whether to show Export buttons (super admins and the operations team). Only hides UI: export actions and routes re-check on the server. */
export function useCanExport() {
  return canExport(useContext(AdminUserContext));
}

/** Orders Report Export button: super admins and the "Admin" role. */
export function useCanExportOrderReport() {
  return canExportOrderReport(useContext(AdminUserContext));
}

/**
 * Role-based actions (Universal Table, subtask 6): true when the signed-in role may do `action`
 * ("view" | "add" | "edit" | "delete") on `permission`, the same rule the server applies.
 *   const canEdit = useCan("cms", "edit");
 */
export function useCan(permission, action = "view") {
  return can(useAdminUser(), permission, action);
}

/** Shows its children only to roles allowed to do `action` on `permission`. The API still checks every request. */
export function Can({ permission, action = "view", children, fallback = null }) {
  return useCan(permission, action) ? children : fallback;
}
