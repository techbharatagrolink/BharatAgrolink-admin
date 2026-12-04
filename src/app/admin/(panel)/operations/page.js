import { redirect } from "next/navigation";

/** The Command Center is part of the Operations Dashboard since 2026-12-05 (one page for the ops team). */
export default function OperationsCenterPage() {
  redirect("/admin/operations/team");
}
