import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusiness } from "@/lib/manage";
import { getActivities, getAreas } from "@/lib/data";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { StatusBadge } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { BranchFields } from "../../BranchFields";
import { addClosure, createCourt, deleteClosure, updateBranch } from "../../actions";

export default async function ManageBranch({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, current, user } = await requireBusiness();
  const { data: b } = await supabase.from("branches").select("*").eq("id", id).eq("business_id", current.id).maybeSingle();
  if (!b) notFound();
  const [areas, activities, { data: courts }, { data: closures }] = await Promise.all([
    getAreas(), getActivities(),
    supabase.from("courts").select("id, name, format, is_active, court_activities(activity:activities(name)), availability_rules(count)").eq("branch_id", id).order("name"),
    supabase.from("availability_exceptions").select("id, starts_at, ends_at, reason, court:courts(name)").eq("branch_id", id).gte("ends_at", new Date().toISOString()).order("starts_at"),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/manage/branches" className="muted hover:underline">← Branches</Link>
        <h1 className="h1 w-full">{b.name}</h1>
        <StatusBadge status={b.status} />
        <Link href={`/branches/${id}`} className="text-sm text-brand-700 hover:underline" target="_blank">View public page ↗</Link>
      </div>

      <section className="card">
        <div className="mb-3 flex items-center justify-between"><h2 className="h2">Courts</h2></div>
        {!courts?.length ? <p className="muted">No courts yet. Add your first court below.</p> : (
          <ul className="divide-y divide-slate-100">
            {courts.map((c) => {
              const rules = (c.availability_rules as unknown as { count: number }[])?.[0]?.count ?? 0;
              return (
                <li key={c.id}>
                  <Link href={`/manage/courts/${c.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:text-brand-700">
                    <span>
                      <span className="font-medium">{c.name}</span>{c.format ? ` · ${c.format}` : ""}
                      <span className="ml-2 text-xs text-slate-500">{((c.court_activities ?? []) as unknown as { activity: { name: string } }[]).map((x) => x.activity?.name).join(", ")}</span>
                    </span>
                    <span className="flex items-center gap-2 text-xs">
                      {rules === 0 && <span className="chip bg-amber-100 text-amber-800">No schedule</span>}
                      {!c.is_active && <span className="chip">Inactive</span>}
                      Edit →
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <details className="mt-4 rounded-xl bg-slate-50 p-4" open={!courts?.length}>
          <summary className="cursor-pointer font-semibold">+ Add a court</summary>
          <ActionForm action={createCourt} className="mt-3 grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="branch" value={id} />
            <div><label className="label" htmlFor="c-name">Court name / number</label><input id="c-name" name="name" required maxLength={60} className="input" placeholder="e.g. Court 1" /></div>
            <div><label className="label" htmlFor="c-format">Format</label><input id="c-format" name="format" maxLength={40} className="input" placeholder="e.g. 5-a-side" /></div>
            <div><label className="label" htmlFor="c-cap">Capacity (players)</label><input id="c-cap" name="capacity" type="number" min={1} max={100} className="input" /></div>
            <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="is_indoor" className="accent-brand-600" /> Indoor</label>
            <fieldset className="sm:col-span-2">
              <legend className="label">Activities this court supports</legend>
              <div className="flex flex-wrap gap-2">
                {activities.map((a) => (
                  <label key={a.id} className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
                    <input type="checkbox" name="activities" value={a.id} className="accent-brand-600" /> {a.icon} {a.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="sm:col-span-2"><SubmitButton pendingText="Adding…">Add court & set schedule</SubmitButton></div>
          </ActionForm>
        </details>
      </section>

      <section className="card">
        <h2 className="h2">Closures & maintenance</h2>
        <p className="muted mt-1">Blocks slots for the whole branch or one court. Existing confirmed bookings are not cancelled automatically — review them on the bookings page.</p>
        {(closures?.length ?? 0) > 0 && (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {closures!.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2">
                <span>{fmtDateTime(c.starts_at)} → {fmtDateTime(c.ends_at)} · {(c.court as unknown as { name: string } | null)?.name ?? "Whole branch"}{c.reason ? ` · ${c.reason}` : ""}</span>
                <ActionForm action={deleteClosure} confirm="Remove this closure?">
                  <input type="hidden" name="closure" value={c.id} /><input type="hidden" name="branch" value={id} />
                  <SubmitButton className="btn-ghost btn-sm text-red-600" pendingText="…">Remove</SubmitButton>
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={addClosure} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" resetOnSuccess>
          <input type="hidden" name="branch" value={id} />
          <div><label className="label" htmlFor="cl-court">Applies to</label>
            <select id="cl-court" name="court" className="input"><option value="">Whole branch</option>{(courts ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><label className="label" htmlFor="cl-start">From</label><input id="cl-start" name="starts_at" type="datetime-local" required className="input" /></div>
          <div><label className="label" htmlFor="cl-end">To</label><input id="cl-end" name="ends_at" type="datetime-local" required className="input" /></div>
          <div><label className="label" htmlFor="cl-reason">Reason</label><input id="cl-reason" name="reason" maxLength={200} className="input" placeholder="e.g. Eid holiday" /></div>
          <div className="lg:col-span-4"><SubmitButton className="btn-secondary">Add closure</SubmitButton></div>
        </ActionForm>
      </section>

      <details className="card">
        <summary className="cursor-pointer font-semibold">Edit branch details</summary>
        <ActionForm action={updateBranch} className="mt-4 space-y-4">
          <input type="hidden" name="branch" value={id} />
          <BranchFields areas={areas} userId={user.id} b={b} />
          <div>
            <label className="label" htmlFor="status">Status</label>
            {b.status === "suspended" ? (
              <><input type="hidden" name="status" value="suspended" /><p className="text-sm text-red-700">Suspended by the MatchDay team. Contact support.</p></>
            ) : (
              <select id="status" name="status" defaultValue={b.status} className="input max-w-xs">
                <option value="active">Active — accepting bookings</option>
                <option value="closed">Temporarily closed</option>
              </select>
            )}
          </div>
          <SubmitButton>Save branch</SubmitButton>
        </ActionForm>
      </details>
    </div>
  );
}
