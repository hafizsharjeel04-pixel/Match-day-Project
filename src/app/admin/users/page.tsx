import { requireSuperAdmin } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { fmtDate } from "@/lib/format";
import { setUser } from "../actions";

export const metadata = { title: "Users" };

type U = { id: string; email: string; display_name: string; global_role: string; is_active: boolean; created_at: string; businesses: string | null };

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const { supabase, user } = await requireSuperAdmin();
  const { data, error } = await supabase.rpc("admin_list_users", { p_search: q ?? null });
  return (
    <div className="space-y-4">
      <h1 className="h1">Users & roles</h1>
      <p className="muted">To make someone a Sub-Admin: ask them to sign up, then assign them to a venue from <strong>Venues</strong> (this sets the role automatically), or change the role here.</p>
      <form className="flex gap-2"><input name="q" defaultValue={q} placeholder="Search email or name" className="input max-w-sm" aria-label="Search users" /><button className="btn-secondary">Search</button></form>
      {error && <p className="text-sm text-red-600">{error.message}</p>}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="data-table">
          <thead><tr><th>User</th><th>Venues</th><th>Joined</th><th>Role & status</th></tr></thead>
          <tbody>
            {((data ?? []) as U[]).map((u) => (
              <tr key={u.id}>
                <td><p className="font-medium">{u.display_name}</p><p className="text-xs text-slate-500">{u.email}</p></td>
                <td className="text-xs">{u.businesses ?? "—"}</td>
                <td className="text-xs">{fmtDate(u.created_at)}</td>
                <td>
                  <ActionForm action={setUser} className="flex flex-wrap items-center gap-2"
                    confirm={u.id === user.id ? "You are editing your own account." : undefined}>
                    <input type="hidden" name="user" value={u.id} />
                    <select name="role" defaultValue={u.global_role} className="input w-36 py-1 text-xs" aria-label="Role">
                      <option value="user">Player</option><option value="sub_admin">Sub-Admin</option><option value="super_admin">Super Admin</option>
                    </select>
                    <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="active" defaultChecked={u.is_active} className="accent-brand-600" /> Active</label>
                    <SubmitButton className="btn-secondary btn-sm" pendingText="…">Save</SubmitButton>
                  </ActionForm>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">Showing up to 200 users. Use search to narrow down.</p>
    </div>
  );
}
