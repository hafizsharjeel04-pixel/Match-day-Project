import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSuperAdmin } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { StatusBadge } from "@/components/ui";
import { assignAdmin, openInVenueDashboard, setBranchStatus, setBusinessStatus } from "../../actions";

export default async function AdminBusiness({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireSuperAdmin();
  const { data: b } = await supabase.from("venue_businesses").select("*").eq("id", id).maybeSingle();
  if (!b) notFound();
  const [{ data: admins }, { data: branches }, { data: users }] = await Promise.all([
    supabase.from("venue_admins").select("user_id, assigned_at, profile:profiles!user_id(display_name)").eq("business_id", id),
    supabase.from("branches").select("id, name, address, status, area:areas(name), courts(id, name, is_active)").eq("business_id", id).order("name"),
    supabase.rpc("admin_list_users", { p_search: null }),
  ]);
  const assigned = new Set((admins ?? []).map((a) => a.user_id));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/businesses" className="muted hover:underline">← Venues</Link>
        <h1 className="h1 w-full">{b.name}</h1>
        <StatusBadge status={b.status} />
        <form action={openInVenueDashboard}><input type="hidden" name="business" value={id} /><button className="btn-secondary btn-sm">Open in venue dashboard</button></form>
      </div>
      {b.description && <p className="text-sm text-slate-700">{b.description}</p>}

      <ActionForm action={setBusinessStatus} className="card flex flex-wrap items-end gap-3">
        <input type="hidden" name="business" value={id} />
        <div><label className="label" htmlFor="status">Publication status</label>
          <select id="status" name="status" defaultValue={b.status} className="input">
            <option value="draft">Draft</option><option value="pending">Pending approval</option><option value="published">Published (visible in search)</option><option value="suspended">Suspended</option>
          </select></div>
        <div className="flex-1"><label className="label" htmlFor="reason">Reason / note to venue</label><input id="reason" name="reason" defaultValue={b.status_reason ?? ""} className="input" /></div>
        <SubmitButton>Update status</SubmitButton>
      </ActionForm>

      <section className="card">
        <h2 className="h2 mb-3">Sub-Admins</h2>
        <ul className="divide-y divide-slate-100">
          {(admins ?? []).map((a) => (
            <li key={a.user_id} className="flex items-center justify-between py-2">
              <span>{(a.profile as unknown as { display_name: string })?.display_name}{b.owner_id === a.user_id && <span className="chip ml-2">Primary</span>}</span>
              <ActionForm action={assignAdmin} confirm="Remove this Sub-Admin's access to the venue?">
                <input type="hidden" name="business" value={id} /><input type="hidden" name="user" value={a.user_id} /><input type="hidden" name="assign" value="false" />
                <SubmitButton className="btn-ghost btn-sm text-red-600" pendingText="…">Revoke</SubmitButton>
              </ActionForm>
            </li>
          ))}
          {!admins?.length && <li className="muted py-2">No Sub-Admin assigned.</li>}
        </ul>
        <ActionForm action={assignAdmin} className="mt-3 flex flex-wrap gap-2">
          <input type="hidden" name="business" value={id} />
          <select name="user" required className="input max-w-md" defaultValue="" aria-label="User to assign">
            <option value="" disabled>Choose a registered user…</option>
            {((users ?? []) as { id: string; email: string; display_name: string; global_role: string }[])
              .filter((u) => !assigned.has(u.id) && u.global_role !== "super_admin")
              .map((u) => <option key={u.id} value={u.id}>{u.display_name} · {u.email}</option>)}
          </select>
          <SubmitButton className="btn-secondary">Assign as Sub-Admin</SubmitButton>
        </ActionForm>
      </section>

      <section className="card">
        <h2 className="h2 mb-3">Branches & courts</h2>
        {!branches?.length ? <p className="muted">No branches yet.</p> : (
          <ul className="space-y-3">
            {branches.map((br) => (
              <li key={br.id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Link href={`/branches/${br.id}`} className="font-medium hover:underline">{br.name}</Link>
                    <p className="text-xs text-slate-500">{br.address}, {(br.area as unknown as { name: string })?.name}</p>
                  </div>
                  <ActionForm action={setBranchStatus} className="flex items-center gap-2">
                    <input type="hidden" name="business" value={id} /><input type="hidden" name="branch" value={br.id} />
                    <select name="status" defaultValue={br.status} className="input py-1 text-xs" aria-label="Branch status">
                      <option value="active">Active</option><option value="closed">Closed</option><option value="suspended">Suspended</option>
                    </select>
                    <SubmitButton className="btn-secondary btn-sm" pendingText="…">Set</SubmitButton>
                  </ActionForm>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {((br.courts ?? []) as { id: string; name: string; is_active: boolean }[]).map((c) => <span key={c.id} className={`chip ${c.is_active ? "" : "line-through"}`}>{c.name}</span>)}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
