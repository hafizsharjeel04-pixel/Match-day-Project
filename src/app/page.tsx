import Link from "next/link";
import { CalendarCheck, Search, Star, Users } from "lucide-react";
import { SearchForm } from "@/components/SearchForm";
import { VenueCard } from "@/components/VenueCard";
import { getActivities, getAreas, type BranchResult } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  const [areas, activities] = await Promise.all([getAreas(), getActivities()]);
  const supabase = await createClient();
  const { data: top } = await supabase.rpc("search_branches", { p_sort: "rating" }).limit(6);

  return (
    <>
      <section className="bg-gradient-to-br from-brand-900 via-brand-700 to-brand-600 text-white">
        <div className="container-page py-16 sm:py-24">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-100">Karachi&apos;s sports booking platform</p>
          <h1 className="mt-3 max-w-2xl text-4xl font-extrabold tracking-tight sm:text-5xl">Find a Turf. Build Your Squad. Play More.</h1>
          <p className="mt-4 max-w-xl text-brand-50">
            Search futsal, padel, badminton and more by area, see real-time slot availability, request a booking and get your squad to RSVP — all in one place.
          </p>
          <div className="mt-8 rounded-2xl bg-white p-4 text-ink shadow-xl sm:p-5">
            <SearchForm areas={areas} activities={activities} />
          </div>
        </div>
      </section>

      <section className="container-page grid gap-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: Search, t: "Discover venues", d: "Filter by area and sport, sort by rating with review counts shown." },
          { icon: CalendarCheck, t: "Book a slot", d: "Pick the activity, court and date. Free slots are clearly marked." },
          { icon: Users, t: "Build your squad", d: "Share an invite link, create matches and track In / Out / Maybe." },
          { icon: Star, t: "Trusted ratings", d: "Only players with completed bookings or matches can leave reviews." },
        ].map(({ icon: Icon, t, d }) => (
          <div key={t} className="card">
            <Icon className="text-brand-600" aria-hidden />
            <p className="mt-3 font-semibold">{t}</p>
            <p className="mt-1 text-sm text-slate-600">{d}</p>
          </div>
        ))}
      </section>

      <section className="container-page pb-16">
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-xl font-bold">Top-rated venues</h2>
          <Link href="/search" className="text-sm font-semibold text-brand-700 hover:underline">See all →</Link>
        </div>
        {top && top.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(top as BranchResult[]).map((r) => <VenueCard key={r.branch_id} r={r} />)}
          </div>
        ) : (
          <p className="muted">Venues will appear here once they are published.</p>
        )}
      </section>
    </>
  );
}
