import type { Activity, Area } from "@/lib/types";

export function SearchForm({ areas, activities, values = {}, compact = false }:
  { areas: Area[]; activities: Activity[]; values?: Record<string, string | undefined>; compact?: boolean }) {
  return (
    <form action="/search" className={`grid gap-3 ${compact ? "sm:grid-cols-[1fr_1fr_auto]" : "sm:grid-cols-[1fr_1fr_auto]"}`}>
      <div>
        <label htmlFor="area" className="label">Area</label>
        <select id="area" name="area" defaultValue={values.area ?? ""} className="input">
          <option value="">All areas in Karachi</option>
          {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="activity" className="label">Sport / activity</label>
        <select id="activity" name="activity" defaultValue={values.activity ?? ""} className="input">
          <option value="">Any activity</option>
          {activities.map((a) => <option key={a.id} value={a.id}>{a.icon} {a.name}</option>)}
        </select>
      </div>
      <div className="flex items-end">
        <button className="btn-primary w-full sm:w-auto">Search venues</button>
      </div>
    </form>
  );
}
