import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { getSession } from "@/lib/auth";
import { fmtDate, fmtPKR, DAYS } from "@/lib/format";
import { Stars } from "@/components/ui";
import { ReportForm } from "@/components/ReportForm";
import { BookingWidget } from "./BookingWidget";

export default async function BranchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getSession();
  const { data: branch } = await supabase
    .from("branches")
    .select("*, area:areas(name), business:venue_businesses(id, name, description, logo_url, status)")
    .eq("id", id)
    .maybeSingle();
  if (!branch) notFound();

  const [{ data: siblings }, { data: courts }, { data: reviews }, { data: stats }] = await Promise.all([
    supabase.from("branches").select("id, name, area:areas(name)").eq("business_id", branch.business.id).eq("status", "active").neq("id", id),
    supabase.from("courts").select("id, name, format, capacity, is_indoor, is_active, court_activities(activity:activities(id, name, icon, is_active)), availability_rules(day_of_week, open_time, close_time, price, slot_minutes)")
      .eq("branch_id", id).eq("is_active", true).order("name"),
    supabase.from("venue_reviews").select("id, stars, comment, owner_response, created_at, reviewer:profiles!reviewer_id(display_name)")
      .eq("branch_id", id).eq("status", "visible").order("created_at", { ascending: false }).limit(30),
    supabase.from("branch_rating_stats").select("*").eq("branch_id", id).maybeSingle(),
  ]);

  type CA = { activity: { id: string; name: string; icon: string | null; is_active: boolean } | null };
  type Rule = { day_of_week: number; open_time: string; close_time: string; price: number; slot_minutes: number };
  const actMap = new Map<string, { id: string; name: string; icon: string | null }>();
  const widgetCourts = (courts ?? []).map((c) => {
    const acts = ((c.court_activities ?? []) as unknown as CA[]).map((x) => x.activity).filter((a) => a && a.is_active) as { id: string; name: string; icon: string | null }[];
    acts.forEach((a) => actMap.set(a.id, a));
    return { id: c.id, name: c.name, format: c.format, is_indoor: c.is_indoor, activityIds: acts.map((a) => a.id) };
  });
  const allRules = (courts ?? []).flatMap((c) => (c.availability_rules ?? []) as Rule[]);
  const minPrice = allRules.length ? Math.min(...allRules.map((r) => Number(r.price))) : null;
  const daysOpen = [...new Set(allRules.map((r) => r.day_of_week))].sort();
  const area = branch.area as unknown as { name: string };
  const closed = branch.status !== "active";

  return (
    <div className="container-page py-8">
      <nav className="mb-4 text-sm text-slate-500" aria-label="Breadcrumb">
        <Link href="/search" className="hover:underline">Venues</Link> / <Link href={`/venues/${branch.business.id}`} className="hover:underline">{branch.business.name}</Link> / {branch.name}
      </nav>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-brand-500 to-brand-900">
            {branch.photos?.length ? (
              <div className="flex snap-x gap-1 overflow-x-auto">
                {(branch.photos as string[]).map((p) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={p} src={p} alt={`${branch.name} photo`} className="h-64 w-full flex-none snap-center object-cover sm:w-2/3" />
                ))}
              </div>
            ) : <div className="grid h-48 place-items-center text-6xl text-white/80">🏟️</div>}
          </div>

          <div>
            <h1 className="h1">{branch.business.name} — {branch.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-slate-600">
              <span className="flex items-center gap-1"><MapPin size={15} aria-hidden /> {branch.address}, {area?.name}</span>
              <Stars value={stats?.avg_rating ?? 0} count={stats?.review_count ?? 0} />
              {minPrice !== null && <span>From <strong>{fmtPKR(minPrice)}</strong> / slot</span>}
            </div>
            {closed && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">This branch is temporarily closed for bookings.</p>}
            {branch.business.description && <p className="mt-4 whitespace-pre-line text-slate-700">{branch.business.description}</p>}
          </div>

          {(siblings?.length ?? 0) > 0 && (
            <div className="card">
              <p className="h2">Other branches of {branch.business.name}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {siblings!.map((s) => (
                  <Link key={s.id} href={`/branches/${s.id}`} className="btn-secondary btn-sm">
                    {s.name} · {(s.area as unknown as { name: string })?.name}
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="card">
            <p className="h2">Courts & activities</p>
            {(courts ?? []).length === 0 ? <p className="muted mt-2">No courts listed yet.</p> : (
              <ul className="mt-3 divide-y divide-slate-100">
                {(courts ?? []).map((c) => {
                  const rules = (c.availability_rules ?? []) as Rule[];
                  const prices = rules.map((r) => Number(r.price));
                  return (
                    <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <div>
                        <p className="font-medium">{c.name}</p>
                        <p className="text-xs text-slate-500">
                          {[c.format, c.is_indoor ? "Indoor" : "Outdoor", c.capacity ? `${c.capacity} players` : null].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        {((c.court_activities ?? []) as unknown as CA[]).map((x) => x.activity && <span key={x.activity.id} className="chip">{x.activity.icon} {x.activity.name}</span>)}
                        {prices.length > 0 && <span className="ml-2 text-sm">{fmtPKR(Math.min(...prices))}{Math.max(...prices) !== Math.min(...prices) ? `–${fmtPKR(Math.max(...prices)).replace("Rs ", "")}` : ""}</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="card">
            <p className="h2">Information</p>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="font-medium">Open days</dt><dd className="text-slate-600">{daysOpen.length ? daysOpen.map((d) => DAYS[d].slice(0, 3)).join(", ") : "—"}</dd></div>
              {branch.hours_note && <div><dt className="flex items-center gap-1 font-medium"><Clock size={14} aria-hidden /> Hours</dt><dd className="text-slate-600">{branch.hours_note}</dd></div>}
              {branch.contact_phone && <div><dt className="flex items-center gap-1 font-medium"><Phone size={14} aria-hidden /> Phone</dt><dd><a className="text-brand-700 hover:underline" href={`tel:${branch.contact_phone}`}>{branch.contact_phone}</a></dd></div>}
              {branch.contact_email && <div><dt className="flex items-center gap-1 font-medium"><Mail size={14} aria-hidden /> Email</dt><dd><a className="text-brand-700 hover:underline" href={`mailto:${branch.contact_email}`}>{branch.contact_email}</a></dd></div>}
              {(branch.facilities as string[])?.length > 0 && (
                <div className="sm:col-span-2"><dt className="font-medium">Facilities</dt>
                  <dd className="mt-1 flex flex-wrap gap-1">{(branch.facilities as string[]).map((f) => <span key={f} className="chip">{f}</span>)}</dd></div>
              )}
              {branch.latitude && branch.longitude && (
                <div><dt className="font-medium">Map</dt><dd><a className="text-brand-700 hover:underline" target="_blank" rel="noreferrer"
                  href={`https://www.google.com/maps?q=${branch.latitude},${branch.longitude}`}>Open in Google Maps</a></dd></div>
              )}
            </dl>
          </div>

          <div className="card">
            <div className="flex items-center justify-between">
              <p className="h2">Reviews</p>
              <Stars value={stats?.avg_rating ?? 0} count={stats?.review_count ?? 0} />
            </div>
            <p className="mt-1 text-xs text-slate-500">Only customers with a completed booking at this branch can leave a review.</p>
            {(reviews ?? []).length === 0 ? <p className="muted mt-3">No reviews yet.</p> : (
              <ul className="mt-3 space-y-4">
                {reviews!.map((r) => (
                  <li key={r.id} className="border-t border-slate-100 pt-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{(r.reviewer as unknown as { display_name: string })?.display_name ?? "Player"}</p>
                      <span className="text-xs text-slate-500">{fmtDate(r.created_at)}</span>
                    </div>
                    <p className="text-amber-500" aria-label={`${r.stars} stars`}>{"★".repeat(r.stars)}<span className="text-slate-300">{"★".repeat(5 - r.stars)}</span></p>
                    {r.comment && <p className="mt-1 text-sm text-slate-700">{r.comment}</p>}
                    {r.owner_response && <p className="mt-2 rounded-lg bg-slate-50 p-2 text-sm"><span className="font-medium">Venue response:</span> {r.owner_response}</p>}
                    {user && <div className="mt-1"><ReportForm targetType="venue_review" targetId={r.id} label="Report review" /></div>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="card">
            <p className="h2 mb-4">Book a slot</p>
            {closed || actMap.size === 0 ? (
              <p className="muted">{closed ? "Bookings are paused at this branch." : "No bookable courts yet."}</p>
            ) : (
              <BookingWidget branchId={id} signedIn={!!user} courts={widgetCourts} activities={[...actMap.values()].sort((a, b) => a.name.localeCompare(b.name))} />
            )}
          </div>
          {user && <div className="mt-3 px-1"><ReportForm targetType="branch" targetId={id} label="Report this venue" /></div>}
        </aside>
      </div>
    </div>
  );
}
