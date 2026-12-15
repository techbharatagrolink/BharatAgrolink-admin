import { redirect } from "next/navigation";

/** The books moved to their own Accounts section; old /admin/finance/books/* links land on the new pages. */
export default async function OldBooksPath({ params, searchParams }) {
  const { path = [] } = await params;
  const parts = path.map((p, i) => (i === 0 && p === "accounts" ? "chart-of-accounts" : encodeURIComponent(p)));
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries((await searchParams) ?? {})) for (const one of [].concat(v)) sp.append(k, one);
  const qs = sp.toString();
  redirect(`/admin/accounts${parts.length ? `/${parts.join("/")}` : ""}${qs ? `?${qs}` : ""}`);
}
