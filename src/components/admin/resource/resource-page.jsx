import { getResource } from "@/lib/content/admin/resources";
import { checkPermission } from "@/lib/auth/session";
import { can, columnVisible } from "@/lib/auth/permissions";
import { listResource, resolveFilterOptions, resolveFormOptions, withReasonOptions } from "@/lib/services/admin/resources";
import { LinkTabs, Notice, PageHeader } from "@/components/ui/page";
import { PermissionDenied } from "@/components/ui/states";
import { ButtonLink } from "@/components/ui/button";
import { CreateOrderButton } from "@/components/admin/orders/create-order-dialog";
import { ResourceTable } from "./resource-table";

function tabHref(pathname, searchParams, field, value) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(searchParams)) {
    if (k === "page" || k === field || v == null || v === "") continue;
    params.set(k, Array.isArray(v) ? v[0] : v);
  }
  if (value) params.set(field, value);
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

/** Server component rendering any registry resource with permission checks. */
export async function ResourcePage({ resourceKey, pathname, searchParams, actions, children, aside }) {
  const resource = getResource(resourceKey);
  const { user, allowed } = await checkPermission(resource.permission, "view");
  if (!allowed) {
    return (
      <>
        <PageHeader title={resource.title} />
        <PermissionDenied module={resource.title} />
      </>
    );
  }

  // `capability` = a B2B capability the API also checks (derived from the role's menu grants).
  const permitted = (list = []) =>
    list.filter((a) => can(user, resource.permission, a.permission ?? "edit") && (!a.adminOnly || user.role?.superAdmin) && (!a.capability || user.role.superAdmin || user.b2b?.capabilities?.includes(a.capability)));
  // the list, action reasons, filter options and form options all load at the same time (they ran one after another)
  const [data, rowActions, resolvedFilters, bulkActions, optionSets] = await Promise.all([
    listResource(resourceKey, searchParams, user),
    withReasonOptions(permitted(resource.rowActions), user),
    resolveFilterOptions(resource, user),
    withReasonOptions(permitted(resource.bulkActions), user),
    resolveFormOptions(resource, user),
  ]);
  const tabField = resource.tabs?.field;
  const activeTab = tabField ? (Array.isArray(searchParams[tabField]) ? searchParams[tabField][0] : searchParams[tabField]) || "" : "";
  const tabs = tabField
    ? [
        { value: "", label: "All", href: tabHref(pathname, searchParams, tabField, ""), count: data.tabCounts?.all ?? 0 },
        ...resource.tabs.values.map((value) => ({
          value,
          label: resource.tabs.labels?.[value] ?? value.replace(/_/g, " "),
          href: tabHref(pathname, searchParams, tabField, value),
          count: data.tabCounts?.[value] ?? 0,
        })),
      ]
    : null;

  const tableData = { rows: data.rows, total: data.total, page: data.page, pageSize: data.pageSize, pageCount: data.pageCount };
  // The row already opens its detail page via rowHref (first column); mirror that as an explicit
  // "View" action too, since some rows hide/truncate that column or users expect it in the menu.
  const viewAction = resource.rowHref && !rowActions.some((a) => a.href === resource.rowHref) ? [{ id: "view", label: "View", href: resource.rowHref }] : [];
  const links = (resource.headerActions ?? []).filter((a) => can(user, a.permission ?? resource.permission, a.action ?? "view"));
  const headerActions =
    actions || links.length ? (
      <>
        {links.map((a) =>
          a.dialog === "manualOrder" ? (
            <CreateOrderButton key={a.href} label={a.label} href={a.href} primary={a.primary} />
          ) : (
            <ButtonLink key={a.href} href={a.href} size="sm" variant={a.primary ? "primary" : "secondary"}>
              {a.label}
            </ButtonLink>
          ),
        )}
        {actions}
      </>
    ) : null;

  // `sections`: pages that belong together (e.g. Staff users | Deleted staff log), shown as tabs above the list
  const sections = resource.sections?.length ? resource.sections.map((s) => ({ value: s.href, label: s.label, href: s.href })) : null;
  const table = (
    <>
      {sections && <LinkTabs tabs={sections} active={pathname} />}
      {tabs && <LinkTabs tabs={tabs} active={activeTab} />}
      <ResourceTable
        resourceKey={resourceKey}
        resource={{
          title: resource.title,
          columns: resource.columns.filter((column) => columnVisible(user, column)),
          filters: resolvedFilters,
          search: resource.search,
          searchFields: resource.searchFields,
          resetKeys: tabField ? [tabField] : [],
          dateRange: resource.dateRange,
          columnFilters: resource.columnFilters,
          rowHref: resource.rowHref,
          exportable: resource.exportable,
          // `requires` on a form field hides it like a column (e.g. B2B floor price without margin rights); the API ignores it too.
          form: resource.form ? { title: resource.form.title, fields: resource.form.fields.filter((field) => columnVisible(user, field)), requireReason: resource.form.requireReason } : null,
        }}
        data={tableData}
        canAdd={Boolean(resource.form) && can(user, resource.permission, "add") && !resource.noAdd}
        rowActions={[...viewAction, ...rowActions]}
        bulkActions={bulkActions}
        optionSets={optionSets}
      />
    </>
  );

  return (
    <>
      <PageHeader title={resource.title} description={resource.description} actions={headerActions} />
      {data.unavailable ? <Notice tone="warning">{data.unavailable}</Notice> : null}
      {typeof children === "function" ? children(data) : children}
      {aside ? (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-4">{table}</div>
          {aside}
        </div>
      ) : (
        table
      )}
    </>
  );
}
