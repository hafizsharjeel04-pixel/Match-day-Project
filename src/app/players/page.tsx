import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getActivities, getAreas } from "@/lib/data";
import { Avatar, Empty, PageHeader, Stars } from "@/components/ui";

export const metadata = { title: "Find players" };

type Player = { id: string; display_name: string; avatar_url: string | null; area_name: string | null; playing_position: string | null;
  experience: string | null; availability_note: string | null; sports: string[] | null; avg_rating: number; review_count: number };

export default async function PlayersPage({ searchParams }: { searchParams: Promise<{ area?: string; activity?: string; q?: string; sort?: string }> }) {
  const sp = await searchParams;
  const { supabase, profile } = await requireUser();
  const [areas, activities] = await Promise.all([getAreas(), getActivities()]);
  const { data } = await supabase.rpc("search_players", {
    p_area: sp.area || null, p_activity: sp.activity || null, p_query: sp.q || null, p_sort: sp.sort === "name" ? "name" : "rating",
  });
  const players = ((data ?? []) as Player[]).filter((p) => p.id !== profile.id);

  return (
    <div className="container-page py-8">
      <PageHeader title="Find players" subtitle="Players who opted in to be discoverable. Ratings are teammates' opinions, shown with review counts." />
      {!profile.discoverable && (
        <p className="mb-4 rounded-lg bg-sky-50 px-4 py-3 text-sm text-sky-800">Want captains to find you too? Turn on discovery in <Link href="/profile" className="font-semibold underline">your profile</Link>.</p>
      )}
      <form className="card mb-6 grid gap-3 sm:grid-cols-5" action="/players">
        <div className="sm:col-span-2"><label className="label" htmlFor="q">Name</label><input id="q" name="q" defaultValue={sp.q} className="input" /></div>
        <div><label className="label" htmlFor="area">Area</label>
          <select id="area" name="area" defaultValue={sp.area ?? ""} className="input"><option value="">Any</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
        <div><label className="label" htmlFor="activity">Sport</label>
          <select id="activity" name="activity" defaultValue={sp.activity ?? ""} className="input"><option value="">Any</option>{activities.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
        <div><label className="label" htmlFor="sort">Sort</label>
          <select id="sort" name="sort" defaultValue={sp.sort ?? "rating"} className="input"><option value="rating">Highest rated</option><option value="name">Name</option></select></div>
        <div className="sm:col-span-5"><button className="btn-primary">Search</button></div>
      </form>
      {players.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {players.map((p) => (
            <Link key={p.id} href={`/players/${p.id}`} className="card flex gap-3 transition hover:shadow-md">
              <Avatar name={p.display_name} url={p.avatar_url} size={48} />
              <div className="min-w-0">
                <p className="font-semibold">{p.display_name}</p>
                <Stars value={p.avg_rating} count={p.review_count} />
                <p className="mt-1 truncate text-xs text-slate-500">{[p.area_name, p.playing_position, p.experience].filter(Boolean).join(" · ")}</p>
                <div className="mt-1 flex flex-wrap gap-1">{(p.sports ?? []).map((s) => <span key={s} className="chip">{s}</span>)}</div>
              </div>
            </Link>
          ))}
        </div>
      ) : <Empty title="No players found" text="Try a different area or sport." />}
    </div>
  );
}
