import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Stars } from "@/components/ui";

// A venue business with several branches: the customer picks a branch first (AT-19).
export default async function VenuePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ area?: string }> }) {
  const { id } = await params;
  const { area } = await searchParams;
  const supabase = await createClient();
  const { data: business } = await supabase.from("venue_businesses").select("id, name, description, logo_url").eq("id", id).maybeSingle();
  if (!business) notFound();
  const { data: branches } = await supabase.from("branches").select("id, name, address, area_id, photos, area:areas(name)")
    .eq("business_id", id).eq("status", "active").order("name");
  const { data: stats } = await supabase.from("branch_rating_stats").select("*").in("branch_id", (branches ?? []).map((b) => b.id));
  const statMap = new Map((stats ?? []).map((s) => [s.branch_id, s]));
  const sorted = [...(branches ?? [])].sort((a, b) => Number(b.area_id === area) - Number(a.area_id === area));
  const total = (stats ?? []).reduce((n, s) => n + s.review_count, 0);
  const avg = total ? (stats ?? []).reduce((n, s) => n + Number(s.avg_rating) * s.review_count, 0) / total : 0;

  return (
    <div className="container-page py-8">
      <h1 className="h1">{business.name}</h1>
      <div className="mt-2 flex items-center gap-3 text-sm text-slate-600">
        <Stars value={avg} count={total} /> <span className="text-xs">(all branches combined)</span>
      </div>
      {business.description && <p className="mt-4 max-w-3xl whitespace-pre-line text-slate-700">{business.description}</p>}
      <h2 className="mt-8 mb-3 text-lg font-semibold">Choose a branch</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((b) => {
          const s = statMap.get(b.id);
          return (
            <Link key={b.id} href={`/branches/${b.id}`} className="card transition hover:shadow-md">
              {b.area_id === area && <span className="chip mb-2 bg-brand-100 text-brand-700">In your selected area</span>}
              <p className="font-semibold">{b.name}</p>
              <p className="mt-1 flex items-center gap-1 text-sm text-slate-500"><MapPin size={14} aria-hidden /> {b.address}, {(b.area as unknown as { name: string })?.name}</p>
              <div className="mt-2"><Stars value={s?.avg_rating ?? 0} count={s?.review_count ?? 0} /></div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
