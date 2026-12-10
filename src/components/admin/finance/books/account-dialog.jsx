"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { saveAccountAction } from "@/lib/actions/admin/finance-books";

const CLASSES = [
  { value: "asset", label: "Asset" },
  { value: "liability", label: "Liability" },
  { value: "equity", label: "Equity" },
  { value: "income", label: "Income" },
  { value: "expense", label: "Expense" },
];

const blank = { code: "", name: "", accountClass: "expense", detailType: "", parentCode: "", note: "", isActive: true, isGroup: false, reason: "" };

/**
 * New / edit Chart of Accounts row (Super Admin). Code and class are locked by the API once entries use the
 * account; a balance must be zero before it is made inactive.
 */
export function AccountDialog({ account, groups }) {
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(blank);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const editing = Boolean(account);

  const openDialog = () => {
    setValues(account ? {
      code: account.code, name: account.name, accountClass: account.accountClass, detailType: account.detailType ?? "",
      parentCode: account.parentCode ?? "", note: account.note ?? "", isActive: account.isActive, isGroup: account.isGroup, reason: "",
    } : blank);
    setErrors({});
    setMessage("");
    setOpen(true);
  };
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e }));
  const parentOptions = groups.filter((g) => g.accountClass === values.accountClass && g.code !== values.code)
    .map((g) => ({ value: g.code, label: `${g.code} · ${g.name}` }));

  const submit = () => start(async () => {
    const result = await saveAccountAction(account?.id ?? null, values);
    if (!result.ok) {
      setErrors(result.fieldErrors ?? {});
      setMessage(result.message);
      return;
    }
    notify(editing ? "Account saved." : "Account created.");
    setOpen(false);
    router.refresh();
  });

  return (
    <>
      {editing ? (
        <Button size="xs" variant="ghost" onClick={openDialog} aria-label={`Edit ${account.code}`}>
          <Pencil className="size-3.5" aria-hidden />
        </Button>
      ) : (
        <Button variant="primary" onClick={openDialog}>
          <Plus className="size-4" aria-hidden /> New account
        </Button>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? `Edit ${account.code} · ${account.name}` : "New account"}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>Cancel</Button>
            <Button variant="primary" onClick={submit} loading={pending}>{editing ? "Save" : "Create"}</Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Code" required error={errors.code} hint="4 to 6 digits, e.g. 6205">
            <Input value={values.code} onChange={set("code")} inputMode="numeric" maxLength={6} />
          </Field>
          <Field label="Class" required error={errors.accountClass}>
            <Select value={values.accountClass} onChange={set("accountClass")} options={CLASSES} />
          </Field>
          <Field label="Name" required error={errors.name} className="sm:col-span-2">
            <Input value={values.name} onChange={set("name")} maxLength={150} />
          </Field>
          <Field label="Parent group" error={errors.parentCode}>
            <Select value={values.parentCode} onChange={set("parentCode")} options={parentOptions} placeholder="None (top level)" />
          </Field>
          <Field label="Type" error={errors.detailType} hint="e.g. Bank, Other Current Asset, Expense">
            <Input value={values.detailType} onChange={set("detailType")} maxLength={60} />
          </Field>
          <Field label="Note" error={errors.note} className="sm:col-span-2">
            <Input value={values.note} onChange={set("note")} maxLength={500} />
          </Field>
          {editing ? (
            <>
              <div className="sm:col-span-2">
                <Checkbox label="Active (inactive accounts cannot receive entries)" checked={values.isActive} onChange={set("isActive")} />
              </div>
              <Field label="Reason for the change" error={errors.reason} className="sm:col-span-2">
                <Input value={values.reason} onChange={set("reason")} maxLength={300} />
              </Field>
            </>
          ) : (
            <div className="sm:col-span-2">
              <Checkbox label="Group heading (holds accounts, no entries)" checked={values.isGroup} onChange={set("isGroup")} />
            </div>
          )}
        </div>
        {message && <p className="mt-3 text-sm text-danger-ink">{message}</p>}
      </Dialog>
    </>
  );
}
