"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { createRoleAction } from "@/lib/actions/admin/settings";

/**
 * "Add role" on Roles & Permissions. Super admins only: the page renders it only for them, and the
 * action and the API re-check. After saving, it opens the new role's permission matrix.
 * roles: [{ id, name, superAdmin }] — existing roles to copy permissions from.
 */
export function AddRole({ roles = [] }) {
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [copyFrom, setCopyFrom] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (busy) return;
    setOpen(false);
    setName("");
    setCopyFrom("");
    setError("");
  };

  const submit = async (event) => {
    event?.preventDefault();
    const title = name.trim();
    if (!title) return setError("Enter a role name.");
    if (roles.some((r) => r.name.trim().toLowerCase() === title.toLowerCase())) return setError("A role with this name already exists.");
    setBusy(true);
    setError("");
    const result = await createRoleAction(title, copyFrom);
    setBusy(false);
    if (!result?.ok) return setError(result?.message || "Could not add the role.");
    notify({ message: `${result.message} Set its permissions below.`, tone: "success" });
    setOpen(false);
    setName("");
    setCopyFrom("");
    router.push(result.id != null ? `/admin/roles/${result.id}` : "/admin/roles");
  };

  const copyable = roles.filter((r) => !r.superAdmin);

  return (
    <>
      <Button variant="primary" size="sm" onClick={() => setOpen(true)}>
        <Plus className="size-4" /> Add role
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title="Add role"
        description="Create a role, then choose what it can view, add, edit and delete."
        footer={
          <>
            <Button variant="secondary" onClick={close} disabled={busy}>Cancel</Button>
            <Button variant="primary" onClick={submit} loading={busy} disabled={busy}>Create role</Button>
          </>
        }
      >
        <form onSubmit={submit} className="space-y-4">
          <Field label="Role name" required error={error || undefined}>
            {({ id, invalid, describedBy }) => (
              <Input id={id} value={name} onChange={(e) => setName(e.target.value)} maxLength={150} placeholder="e.g. Sales Executive" autoFocus aria-invalid={invalid} aria-describedby={describedBy} />
            )}
          </Field>
          <Field label="Start with permissions of" hint="Optional. You can change every permission on the next screen.">
            {({ id }) => (
              <Select id={id} value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
                <option value="">No permissions (start empty)</option>
                {copyable.map((r) => (
                  <option key={r.id} value={String(r.id)}>{r.name}</option>
                ))}
              </Select>
            )}
          </Field>
          <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
        </form>
      </Dialog>
    </>
  );
}
