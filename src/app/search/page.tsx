import { VenueCard } from "@/components/VenueCard";
import { Empty, PageHeader } from "@/components/ui";
import { getActivities, getAreas, type BranchResult } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Find a venue" };

type SP = { area?: string; activity?: string; q?: string; sort?: string; min?: string; max?: string; rating?: string };

export default async function SearchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const [areas, activities] = await Promise.all([getAreas(), getActivities()]);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_branches", {
    p_area: sp.area || null,
    p_activity: sp.activity || null,
    p_query: sp.q || null,
    p_sort: sp.sort === "price" ? "price" : "rating",
    p_min_price: sp.min ? Number(sp.min) : null,
    p_max_price: sp.max ? Number(sp.max) : null,
    p_min_rating: sp.rating ? Number(sp.rating) : null,
  });
  const results = (data ?? []) as BranchResult[];

  return (
    <div className="container-page py-8">
      <PageHeader title="Find a venue" subtitle="Choose an area and activity. Open a venue to see live slot availability." />
      <form className="card mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-7" action="/search">
        <div className="lg:col-span-2">
          <label className="label" htmlFor="q">Venue name</label>
          <input id="q" name="q" defaultValue={sp.q} className="input" placeholder="e.g. Arena" />
        </div>
        <div>
          <label className="label" htmlFor="area">Area</label>
          <select id="area" name="area" defaultValue={sp.area ?? ""} className="input">
            <option value="">All areas</option>
            {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="activity">Activity</label>
          <select id="activity" name="activity" defaultValue={sp.activity ?? ""} className="input">
            <option value="">Any</option>
            {activities.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="max">Max price (Rs)</label>
          <input id="max" name="max" type="number" min={0} step={100} defaultValue={sp.max} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="rating">Min rating</label>
          <select id="rating" name="rating" defaultValue={sp.rating ?? ""} className="input">
            <option value="">Any</option>
            <option value="3">3+ ★</option>
            <option value="4">4+ ★</option>
            <option value="4.5">4.5+ ★</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="sort">Sort by</label>
          <select id="sort" name="sort" defaultValue={sp.sort ?? "rating"} className="input">
            <option value="rating">Highest rated</option>
            <option value="price">Lowest price</option>
          </select>
        </div>
        <div className="flex items-end gap-2 lg:col-span-7">
          <button className="btn-primary">Apply filters</button>
          <a href="/search" className="btn-ghost">Clear</a>
        </div>
      </form>

      {error && <p className="mb-4 text-sm text-red-600">Could not load venues: {error.message}</p>}
      <p className="mb-3 text-sm text-slate-500">
        {results.length} venue{results.length === 1 ? "" : "s"} found · ratings shown with review counts · availability is checked on the venue page
      </p>
      {results.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((r) => <VenueCard key={r.branch_id} r={r} />)}
        </div>
      ) : (
        <Empty title="No venues match these filters" text="Try another area or activity." />
      )}
    </div>
  );
}
