import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth";
import { Stat } from "@/components/ui";

export const metadata = { title: "Admin" };

export default async function AdminHome() {
  const { supabase } = await requireSuperAdmin();
  await supabase.rpc("refresh_statuses");
  const { data } = await supabase.rpc("admin_platform_stats");
  const s = (data ?? {}) as Record<string, number | null>;
  return (
    <div className="space-y-6">
      <h1 className="h1">Platform overview</h1>
      {(s.pending_approval ?? 0) > 0 && <Link href="/admin/businesses?status=pending" className="block rounded-lg bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">{s.pending_approval} venue(s) waiting for approval →</Link>}
      {(s.open_reports ?? 0) > 0 && <Link href="/admin/moderation" className="block rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{s.open_reports} open report(s) →</Link>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Registered users" value={s.users ?? 0} hint={`${s.sub_admins ?? 0} Sub-Admins`} />
        <Stat label="Venue businesses" value={s.businesses ?? 0} hint={`${s.published ?? 0} published`} />
        <Stat label="Branches / courts" value={`${s.branches ?? 0} / ${s.courts ?? 0}`} />
        <Stat label="Bookings" value={s.bookings_total ?? 0} hint={`${s.bookings_30d ?? 0} in last 30 days · ${s.bookings_pending ?? 0} pending`} />
        <Stat label="Squads" value={s.squads ?? 0} />
        <Stat label="Matches" value={s.matches ?? 0} />
        <Stat label="Venue reviews" value={s.venue_reviews ?? 0} hint={s.avg_venue_rating ? `Average ${s.avg_venue_rating} ★` : undefined} />
        <Stat label="Open reports" value={s.open_reports ?? 0} />
      </div>
    </div>
  );
}
