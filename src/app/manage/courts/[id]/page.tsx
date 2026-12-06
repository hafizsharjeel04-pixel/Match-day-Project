import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusiness } from "@/lib/manage";
import { getActivities } from "@/lib/data";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { Notice } from "@/components/ui";
import { DAYS, fmtPKR } from "@/lib/format";
import { addRules, deleteCourt, deleteRule, updateCourt } from "../../actions";

export default async function ManageCourt({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const { id } = await params;
  const { new: isNew } = await searchParams;
  const { supabase, current } = await requireBusiness();
  const { data: c } = await supabase.from("courts").select("*, branch:branches(id, name, business_id), court_activities(activity_id)").eq("id", id).maybeSingle();
  if (!c || c.branch.business_id !== current.id) notFound();
  const [activities, { data: rules }] = await Promise.all([
    getActivities(),
    supabase.from("availability_rules").select("*").eq("court_id", id).order("day_of_week").order("open_time"),
  ]);
  const enabled = new Set(((c.court_activities ?? []) as { activity_id: string }[]).map((x) => x.activity_id));
  const t = (x: string) => x.slice(0, 5);

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/manage/branches/${c.branch.id}`} className="muted hover:underline">← {c.branch.name}</Link>
        <h1 className="h1">{c.name}</h1>
      </div>
      {isNew && <Notice kind="success">Court created. Now add its weekly schedule and prices so customers can book it.</Notice>}

      <section className="card">
        <h2 className="h2">Weekly schedule & prices</h2>
        <p className="muted mt-1">Slots are generated from these hours. If closing time is earlier than opening (e.g. 18:00 → 02:00) the schedule runs past midnight. Changes apply to new bookings only.</p>
        {!rules?.length ? <p className="mt-3 text-sm text-amber-700">No schedule yet — this court cannot be booked.</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="data-table">
              <thead><tr><th>Day</th><th>Hours</th><th>Slot length</th><th>Price / slot</th><th></th></tr></thead>
              <tbody>
                {rules.map((r) => (
                  <tr key={r.id}>
                    <td>{DAYS[r.day_of_week]}</td><td>{t(r.open_time)} – {t(r.close_time)}{r.close_time <= r.open_time ? " (+1 day)" : ""}</td>
                    <td>{r.slot_minutes} min</td><td>{fmtPKR(r.price)}</td>
                    <td className="text-right">
                      <ActionForm action={deleteRule} confirm="Delete this schedule row?">
                        <input type="hidden" name="rule" value={r.id} /><input type="hidden" name="court" value={id} />
                        <SubmitButton className="btn-ghost btn-sm text-red-600" pendingText="…">Delete</SubmitButton>
                      </ActionForm>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <ActionForm action={addRules} className="mt-5 space-y-3 rounded-xl bg-slate-50 p-4">
          <input type="hidden" name="court" value={id} />
          <fieldset>
            <legend className="label">Days</legend>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((d, i) => (
                <label key={d} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
                  <input type="checkbox" name="days" value={i} className="accent-brand-600" /> {d.slice(0, 3)}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-4">
            <div><label className="label" htmlFor="open_time">Opens</label><input id="open_time" name="open_time" type="time" required defaultValue="16:00" className="input" /></div>
            <div><label className="label" htmlFor="close_time">Closes</label><input id="close_time" name="close_time" type="time" required defaultValue="02:00" className="input" /></div>
            <div><label className="label" htmlFor="slot_minutes">Slot length</label>
              <select id="slot_minutes" name="slot_minutes" defaultValue="60" className="input">
                {[30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} minutes</option>)}
              </select></div>
            <div><label className="label" htmlFor="price">Price per slot (Rs)</label><input id="price" name="price" type="number" min={0} step={50} required className="input" /></div>
          </div>
          <SubmitButton>Add schedule</SubmitButton>
          <p className="text-xs text-slate-500">Tip: add a separate row for weekends if prices differ.</p>
        </ActionForm>
      </section>

      <details className="card">
        <summary className="cursor-pointer font-semibold">Edit court</summary>
        <ActionForm action={updateCourt} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="court" value={id} />
          <div><label className="label" htmlFor="name">Name</label><input id="name" name="name" defaultValue={c.name} required maxLength={60} className="input" /></div>
          <div><label className="label" htmlFor="format">Format</label><input id="format" name="format" defaultValue={c.format ?? ""} maxLength={40} className="input" /></div>
          <div><label className="label" htmlFor="capacity">Capacity</label><input id="capacity" name="capacity" type="number" min={1} max={100} defaultValue={c.capacity ?? ""} className="input" /></div>
          <div className="flex items-end gap-4 pb-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" name="is_indoor" defaultChecked={c.is_indoor} className="accent-brand-600" /> Indoor</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="is_active" defaultChecked={c.is_active} className="accent-brand-600" /> Active (bookable)</label>
          </div>
          <fieldset className="sm:col-span-2">
            <legend className="label">Activities</legend>
            <div className="flex flex-wrap gap-2">
              {activities.map((a) => (
                <label key={a.id} className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-1.5 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
                  <input type="checkbox" name="activities" value={a.id} defaultChecked={enabled.has(a.id)} className="accent-brand-600" /> {a.name}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="sm:col-span-2"><SubmitButton>Save court</SubmitButton></div>
        </ActionForm>
        <ActionForm action={deleteCourt} className="mt-4 border-t border-slate-100 pt-4" confirm="Delete this court permanently? Courts with booking history cannot be deleted — deactivate them instead.">
          <input type="hidden" name="court" value={id} /><input type="hidden" name="branch" value={c.branch.id} />
          <SubmitButton className="btn-danger btn-sm">Delete court</SubmitButton>
        </ActionForm>
      </details>
    </div>
  );
}
