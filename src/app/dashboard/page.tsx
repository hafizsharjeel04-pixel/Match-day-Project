import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { BookingRow, BOOKING_SELECT, type BookingListItem } from "@/components/BookingRow";
import { Empty, PageHeader, StatusBadge } from "@/components/ui";
import { fmtDateTime, ROLE_LABEL } from "@/lib/format";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const { supabase, profile, user } = await requireUser();
  await supabase.rpc("refresh_statuses");
  const now = new Date().toISOString();
  const [{ data: upcoming }, { data: memberships }, { data: invites }, { data: notes }] = await Promise.all([
    supabase.from("bookings").select(BOOKING_SELECT).eq("user_id", user.id).in("status", ["pending", "confirmed"]).gte("ends_at", now).order("starts_at").limit(5),
    supabase.from("squad_memberships").select("role, squad:squads(id, name)").eq("user_id", user.id).eq("status", "active"),
    supabase.from("invitations").select("id").eq("user_id", user.id).eq("status", "pending"),
    supabase.from("notifications").select("id, title, body, link, read_at, created_at").order("created_at", { ascending: false }).limit(5),
  ]);
  const squadIds = (memberships ?? []).map((m) => (m.squad as unknown as { id: string }).id);
  const { data: matches } = squadIds.length
    ? await supabase.from("matches").select("id, title, starts_at, status, squad:squads(name), branch:branches(name)").in("squad_id", squadIds).eq("status", "scheduled").order("starts_at").limit(5)
    : { data: [] };

  return (
    <div className="container-page py-8">
      <PageHeader title={`Hi, ${profile.display_name} 👋`} subtitle={`Signed in as ${ROLE_LABEL[profile.global_role]}`}
        action={<Link href="/search" className="btn-primary">Book a venue</Link>} />

      {(invites?.length ?? 0) > 0 && (
        <Link href="/dashboard/invitations" className="mb-6 block rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 hover:bg-amber-100">
          You have {invites!.length} pending invitation{invites!.length > 1 ? "s" : ""} → View
        </Link>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="h2">Upcoming bookings</h2>
              <Link href="/bookings" className="text-sm font-semibold text-brand-700 hover:underline">All bookings →</Link>
            </div>
            {upcoming?.length ? (
              <div className="space-y-2">{(upcoming as unknown as BookingListItem[]).map((b) => <BookingRow key={b.id} b={b} />)}</div>
            ) : <Empty title="No upcoming bookings" text="Find a turf and request a slot." href="/search" cta="Find a venue" />}
          </section>

          <section>
            <h2 className="h2 mb-3">Upcoming matches</h2>
            {matches?.length ? (
              <ul className="space-y-2">
                {matches.map((m) => (
                  <li key={m.id}>
                    <Link href={`/matches/${m.id}`} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 hover:border-brand-500">
                      <div>
                        <p className="font-semibold">{m.title || "Match"} · {(m.squad as unknown as { name: string })?.name}</p>
                        <p className="text-sm text-slate-600">{fmtDateTime(m.starts_at)} · {(m.branch as unknown as { name: string })?.name}</p>
                      </div>
                      <StatusBadge status={m.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="muted">No matches scheduled. Captains create matches from a confirmed booking.</p>}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="h2">My squads</h2>
              <Link href="/squads" className="text-sm font-semibold text-brand-700 hover:underline">Manage</Link>
            </div>
            {memberships?.length ? (
              <ul className="space-y-1">
                {memberships.map((m) => {
                  const s = m.squad as unknown as { id: string; name: string };
                  return (
                    <li key={s.id} className="flex items-center justify-between">
                      <Link href={`/squads/${s.id}`} className="hover:underline">{s.name}</Link>
                      {m.role === "captain" && <span className="chip">Captain</span>}
                    </li>
                  );
                })}
              </ul>
            ) : <p className="muted">You are not in a squad yet.</p>}
          </section>
          <section className="card">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="h2">Notifications</h2>
              <Link href="/notifications" className="text-sm font-semibold text-brand-700 hover:underline">All</Link>
            </div>
            {notes?.length ? (
              <ul className="space-y-3 text-sm">
                {notes.map((n) => (
                  <li key={n.id} className={n.read_at ? "text-slate-500" : ""}>
                    <Link href={n.link ?? "/notifications"} className="hover:underline"><span className="font-medium">{n.title}</span></Link>
                    {n.body && <p className="text-xs">{n.body}</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="muted">Nothing new.</p>}
          </section>
        </aside>
      </div>
    </div>
  );
}
