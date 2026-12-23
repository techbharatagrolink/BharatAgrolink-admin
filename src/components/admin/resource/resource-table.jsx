"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { DataTable } from "@/components/data-table/data-table";
import { resourceActionAction, resourceExportAction, resourceRecordAction, resourceSaveAction, resourceSuggestAction } from "@/lib/actions/admin/resources";
import { syncVisibleOrdersAction } from "@/lib/actions/admin/shipping";
import { RecordFormDrawer } from "./record-form";
import { LeadEditDialog } from "@/components/admin/crm/lead-edit-modal";
import { LeadAddDialog } from "@/components/admin/crm/lead-add-dialog";

const COURIER_FINAL = new Set(["Delivered", "Cancelled", "Rejected", "Return Accepted", "Return Cancelled", "Return Completed"]);

function AssignDialog({ state, onClose, onDone }) {
  const [value, setValue] = useState("");
  const [running, startRunning] = useTransition();
  const { action, ids } = state;
  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title={action.confirm?.title || action.label}
      description={action.confirm?.description}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={running}>
            Cancel
          </Button>
          <Button variant="primary" loading={running} disabled={!value} onClick={() => startRunning(() => onDone(value))}>
            {action.assign.submit ?? `Assign ${ids.length}`}
          </Button>
        </>
      }
    >
      <Field label={action.assign.label} hint={action.assign.hint} required>
        {({ id }) =>
          action.assign.type === "datetime" ? (
            <Input id={id} type="datetime-local" value={value} onChange={(e) => setValue(e.target.value)} />
          ) : (
            <Select id={id} value={value} onChange={(e) => setValue(e.target.value)} options={action.assign.options} placeholder="Select…" />
          )
        }
      </Field>
    </Dialog>
  );
}

/**
 * Client half of a registry resource: wires DataTable to the resource server
 * actions and hosts the add/edit drawer and assign dialog.
 */
export function ResourceTable({ resourceKey, resource, data, canAdd, rowActions, bulkActions, optionSets }) {
  const router = useRouter();
  const { notify } = useToast();
  const [form, setForm] = useState(null);
  const [assign, setAssign] = useState(null);
  const [leadEdit, setLeadEdit] = useState(null);

  const onAction = (actionId, ids, { reason } = {}) => resourceActionAction(resourceKey, actionId, ids, reason ?? "");

  const onCustomAction = (action, ids, rows, clearSelection) => {
    if (action.leadEdit) setLeadEdit(rows[0]?.id ?? ids[0] ?? null);
    else if (action.assign) setAssign({ action, ids, clearSelection });
    else if (action.kind === "form") setForm({ record: rows[0] ?? null, nonce: Date.now() });
  };

  const save = async (values, reason) => {
    const result = await resourceSaveAction(resourceKey, form?.record?.id ?? null, values, reason);
    if (result?.ok) {
      notify({ message: result.message, tone: "success" });
      setForm(null);
      router.refresh();
    }
    return result;
  };

  const runAssign = async (value) => {
    const result = await resourceActionAction(resourceKey, assign?.action?.id, assign?.ids, "", value);
    if (result?.ok) {
      notify({ message: result.message, tone: "success" });
      assign?.clearSelection();
      setAssign(null);
      router.refresh();
    } else notify({ message: result?.message || "Action failed.", tone: "error" });
  };

  const synced = useRef(new Set());
  const ordersList = resourceKey === "orders" || resourceKey === "orders.mine";
  const pageKey = ordersList ? (data?.rows ?? []).map((row) => row.id).join("|") : "";
  useEffect(() => {
    if (!ordersList || !pageKey) return;
    const pending = (data?.rows ?? [])
      .filter((row) => row?.id && !COURIER_FINAL.has(String(row.status ?? "")))
      .map((row) => String(row.id))
      .filter((id) => !synced.current.has(id))
      .slice(0, 20);
    if (!pending.length) return;
    for (const id of pending) synced.current.add(id);
    let cancelled = false;
    syncVisibleOrdersAction(pending).then((result) => {
      if (!cancelled && result?.ok && result.changed > 0) router.refresh();
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ordersList, pageKey, data, router]);

  const formConfig = resource.form;
  return (
    <>
      <DataTable
        id={resourceKey}
        columns={resource.columns}
        // Each row shows the key columns only (the resource's `keyColumns`, or picked automatically).
        keyColumns={resource.keyColumns ?? true}
        // Detail modal: the record's full data from the API (permission-checked), labelled by the form's fields.
        loadRecord={(row) => resourceRecordAction(resourceKey, row.id)}
        recordLabels={Object.fromEntries((resource.form?.fields ?? []).map((f) => [f.name, f.label]))}
        // Lists without a page of their own open the generic record page (app/admin/(panel)/records).
        deepHref={resource.rowHref ? undefined : `/admin/records/${encodeURIComponent(resourceKey)}/{id}`}
        data={data}
        search={
          resource.searchFields?.length
            ? {
                placeholder: resource.search || "Search…",
                // suggestions honour the filters and date already applied to the list
                suggest: (q) => resourceSuggestAction(resourceKey, q, Object.fromEntries(new URLSearchParams(window.location.search))),
              }
            : undefined
        }
        filters={resource.filters ?? []}
        resetKeys={resource.resetKeys ?? []}
        dateRange={resource.dateRange}
        columnFilters={Boolean(resource.columnFilters)}
        rowHref={resource.rowHref}
        rowActions={rowActions}
        bulkActions={bulkActions}
        promoteRowActions
        onAction={onAction}
        onCustomAction={onCustomAction}
        onExport={resource.exportable ? (params) => resourceExportAction(resourceKey, params) : undefined}
        exportName={resourceKey.replace(/\./g, "-")}
        toolbar={
          canAdd && formConfig ? (
            <Button size="sm" variant="primary" onClick={() => setForm({ record: null, nonce: Date.now() })}>
              <Plus className="size-4" aria-hidden /> {resource.addLabel ?? "Add"}
            </Button>
          ) : null
        }
      />
      {form && formConfig && resourceKey === "crm.leads" && !form.record ? (
        // CRM lead sheet: its own "Add lead" pop-up (mobile lookup, Farmer / Dealer, farm, lead)
        <LeadAddDialog
          key={form.nonce}
          fields={formConfig.fields}
          onSubmit={save}
          onClose={() => setForm(null)}
          onOpenLead={(id) => {
            setForm(null);
            setLeadEdit(id);
          }}
        />
      ) : form && formConfig && (
        <RecordFormDrawer
          key={form.nonce}
          open
          onClose={() => setForm(null)}
          title={form.record ? `Edit ${formConfig.title || resource.title}` : formConfig.title || resource.addLabel || `Add to ${resource.title}`}
          description={form.record ? `Record ${form.record.id}` : undefined}
          fields={formConfig.fields}
          record={form.record}
          optionSets={optionSets}
          requireReason={formConfig.requireReason}
          onSubmit={save}
        />
      )}
      {leadEdit != null && <LeadEditDialog leadId={leadEdit} onClose={() => setLeadEdit(null)} />}
      {assign && <AssignDialog state={assign} onClose={() => setAssign(null)} onDone={runAssign} />}
    </>
  );
}
