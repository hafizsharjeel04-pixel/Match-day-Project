import { requireSuperAdmin } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { saveActivity, saveArea } from "../actions";

export const metadata = { title: "Activities & areas" };

export default async function Catalog() {
  const { supabase } = await requireSuperAdmin();
  const [{ data: acts }, { data: areas }] = await Promise.all([
    supabase.from("activities").select("*").order("name"),
    supabase.from("areas").select("*").order("name"),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="h1">Activities & areas</h1>
      <section className="card">
        <h2 className="h2">Activity categories</h2>
        <p className="muted mt-1">Sub-Admins can only offer activities from this list. Deactivating hides it from search and booking.</p>
        <div className="mt-3 space-y-2">
          {(acts ?? []).map((a) => (
            <ActionForm key={a.id} action={saveActivity} className="grid items-center gap-2 sm:grid-cols-[60px_1fr_1fr_100px_auto_auto]">
              <input type="hidden" name="id" value={a.id} />
              <input name="icon" defaultValue={a.icon ?? ""} className="input" aria-label="Icon" maxLength={4} />
              <input name="name" defaultValue={a.name} required className="input" aria-label="Name" />
              <input name="slug" defaultValue={a.slug} required className="input" aria-label="Slug" />
              <input name="default_team_size" type="number" min={1} defaultValue={a.default_team_size ?? ""} className="input" aria-label="Team size" />
              <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="is_active" defaultChecked={a.is_active} className="accent-brand-600" /> Active</label>
              <SubmitButton className="btn-secondary btn-sm" pendingText="…">Save</SubmitButton>
            </ActionForm>
          ))}
          <ActionForm action={saveActivity} resetOnSuccess className="grid items-center gap-2 border-t border-slate-100 pt-3 sm:grid-cols-[60px_1fr_1fr_100px_auto_auto]">
            <input name="icon" className="input" placeholder="🏐" aria-label="Icon" maxLength={4} />
            <input name="name" required className="input" placeholder="New activity name" aria-label="Name" />
            <input name="slug" className="input" placeholder="slug (auto)" aria-label="Slug" />
            <input name="default_team_size" type="number" min={1} className="input" placeholder="Team" aria-label="Team size" />
            <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="is_active" defaultChecked className="accent-brand-600" /> Active</label>
            <SubmitButton className="btn-primary btn-sm" pendingText="…">Add</SubmitButton>
          </ActionForm>
        </div>
      </section>
      <section className="card">
        <h2 className="h2">Areas (Karachi)</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {(areas ?? []).map((a) => (
            <ActionForm key={a.id} action={saveArea} className="flex items-center gap-2">
              <input type="hidden" name="id" value={a.id} />
              <input name="name" defaultValue={a.name} required className="input" aria-label="Area name" />
              <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="is_active" defaultChecked={a.is_active} className="accent-brand-600" /> Active</label>
              <SubmitButton className="btn-secondary btn-sm" pendingText="…">Save</SubmitButton>
            </ActionForm>
          ))}
        </div>
        <ActionForm action={saveArea} resetOnSuccess className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
          <input name="name" required className="input max-w-xs" placeholder="New area" aria-label="New area" />
          <input type="hidden" name="is_active" value="on" />
          <SubmitButton className="btn-primary btn-sm">Add area</SubmitButton>
        </ActionForm>
      </section>
    </div>
  );
}
