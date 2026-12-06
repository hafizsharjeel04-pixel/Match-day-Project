import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { StatusBadge } from "@/components/ui";
import { createBusiness } from "../actions";

export const metadata = { title: "Venues" };

export default async function AdminBusinesses({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const { supabase } = await requireSuperAdmin();
  let q = supabase.from("venue_businesses").select("id, name, status, created_at, owner:profiles!owner_id(display_name), branches(count)").order("created_at", { ascending: false });
  if (status) q = q.eq("status", status);
  const [{ data }, { data: users }] = await Promise.all([q, supabase.rpc("admin_list_users", { p_search: null })]);
  return (
    <div className="space-y-4">
      <h1 className="h1">Venue businesses</h1>
      <div className="flex flex-wrap gap-1">
        {["", "pending", "published", "draft", "suspended"].map((s) => (
          <Link key={s} href={s ? `/admin/businesses?status=${s}` : "/admin/businesses"} className={(status ?? "") === s ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>{s || "All"}</Link>
        ))}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="data-table">
          <thead><tr><th>Business</th><th>Primary Sub-Admin</th><th>Branches</th><th>Status</th></tr></thead>
          <tbody>
            {(data ?? []).map((b) => (
              <tr key={b.id}>
                <td><Link href={`/admin/businesses/${b.id}`} className="font-medium text-brand-700 hover:underline">{b.name}</Link></td>
                <td>{(b.owner as unknown as { display_name: string } | null)?.display_name ?? <span className="text-slate-400">Unassigned</span>}</td>
                <td>{(b.branches as unknown as { count: number }[])?.[0]?.count ?? 0}</td>
                <td><StatusBadge status={b.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ActionForm action={createBusiness} className="card grid gap-3 sm:grid-cols-2">
        <p className="h2 sm:col-span-2">Create a venue business</p>
        <div><label className="label" htmlFor="name">Business name</label><input id="name" name="name" required minLength={2} maxLength={100} className="input" /></div>
        <div><label className="label" htmlFor="owner">Assign Sub-Admin (optional)</label>
          <select id="owner" name="owner" className="input" defaultValue="">
            <option value="">Assign later</option>
            {((users ?? []) as { id: string; email: string; display_name: string; global_role: string }[]).filter((u) => u.global_role !== "super_admin")
              .map((u) => <option key={u.id} value={u.id}>{u.display_name} · {u.email}</option>)}
          </select></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="description">Description</label><textarea id="description" name="description" rows={2} className="input" /></div>
        <div className="sm:col-span-2"><SubmitButton>Create business</SubmitButton></div>
      </ActionForm>
    </div>
  );
}
