import Link from "next/link";
import { requireBusiness } from "@/lib/manage";
import { Stat, StatusBadge } from "@/components/ui";
import { fmtPKR, fmtTimeRange, fmtDate } from "@/lib/format";

export const metadata = { title: "Venue dashboard" };

export default async function ManageHome({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  const { branch } = await searchParams;
  const { supabase, current } = await requireBusiness();
  await supabase.rpc("refresh_statuses");
  const { data: branches } = await supabase.from("branches").select("id, name, status").eq("business_id", current.id).order("name");
  const selected = branches?.find((b) => b.id === branch)?.id ?? null;
  const { data: stats } = await supabase.rpc("business_stats", { p_business: current.id, p_branch: selected });
  let upcoming = supabase.from("bookings")
    .select("id, starts_at, ends_at, status, price, branch:branches(name), court:courts(name), customer:profiles!user_id(display_name)")
    .eq("business_id", current.id).in("status", ["pending", "confirmed"]).gte("starts_at", new Date().toISOString()).order("starts_at").limit(10);
  if (selected) upcoming = upcoming.eq("branch_id", selected);
  const { data: next } = await upcoming;
  const s = (stats ?? {}) as Record<string, number | null>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h1 className="h1">Overview</h1>
          <StatusBadge status={current.status} />
        </div>
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Branch filter">
          <Link href="/manage" className={!selected ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>All branches</Link>
          {(branches ?? []).map((b) => (
            <Link key={b.id} href={`/manage?branch=${b.id}`} className={selected === b.id ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>{b.name}</Link>
          ))}
        </div>
      </div>
      {current.status !== "published" && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Your venue is <strong>{current.status}</strong> and not visible to customers yet. Add branches, courts and schedules, then{" "}
          <Link href="/manage/business" className="font-semibold underline">submit it for approval</Link>.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Pending requests" value={s.pending ?? 0} hint="Awaiting your decision" />
        <Stat label="Upcoming confirmed" value={s.confirmed_upcoming ?? 0} />
        <Stat label="Completed" value={s.completed ?? 0} hint={`${fmtPKR(s.revenue_completed ?? 0)} booked value`} />
        <Stat label="Rating" value={s.avg_rating ? `${Number(s.avg_rating).toFixed(1)} ★` : "—"} hint={`${s.review_count ?? 0} reviews`} />
      </div>
      <section className="card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="h2">Next bookings</h2>
          <Link href="/manage/bookings" className="text-sm font-semibold text-brand-700 hover:underline">Manage →</Link>
        </div>
        {!next?.length ? <p className="muted">No upcoming bookings.</p> : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead><tr><th>Date</th><th>Time</th><th>Branch / court</th><th>Customer</th><th>Price</th><th>Status</th></tr></thead>
              <tbody>
                {next.map((b) => (
                  <tr key={b.id}>
                    <td>{fmtDate(b.starts_at)}</td><td>{fmtTimeRange(b.starts_at, b.ends_at)}</td>
                    <td>{(b.branch as unknown as { name: string })?.name} · {(b.court as unknown as { name: string })?.name}</td>
                    <td>{(b.customer as unknown as { display_name: string })?.display_name}</td>
                    <td>{fmtPKR(b.price)}</td><td><StatusBadge status={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
