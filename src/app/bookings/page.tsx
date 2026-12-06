import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { BookingRow, BOOKING_SELECT, type BookingListItem } from "@/components/BookingRow";
import { Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "My bookings" };

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string }> }) {
  const { tab = "upcoming", page = "1" } = await searchParams;
  const { supabase, user } = await requireUser();
  await supabase.rpc("refresh_statuses");
  const p = Math.max(1, Number(page) || 1);
  const per = 20;
  let q = supabase.from("bookings").select(BOOKING_SELECT, { count: "exact" }).eq("user_id", user.id);
  q = tab === "past"
    ? q.or(`status.in.(completed,rejected,cancelled,expired),ends_at.lt.${new Date().toISOString()}`).order("starts_at", { ascending: false })
    : q.in("status", ["pending", "confirmed"]).gte("ends_at", new Date().toISOString()).order("starts_at");
  const { data, count } = await q.range((p - 1) * per, p * per - 1);
  const pages = Math.ceil((count ?? 0) / per);

  return (
    <div className="container-page max-w-4xl py-8">
      <PageHeader title="My bookings" action={<Link href="/search" className="btn-primary">New booking</Link>} />
      <div className="mb-4 flex gap-2" role="tablist">
        <Link href="/bookings?tab=upcoming" role="tab" aria-selected={tab !== "past"} className={tab !== "past" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>Upcoming</Link>
        <Link href="/bookings?tab=past" role="tab" aria-selected={tab === "past"} className={tab === "past" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>Past & closed</Link>
      </div>
      {data?.length ? (
        <div className="space-y-2">{(data as unknown as BookingListItem[]).map((b) => <BookingRow key={b.id} b={b} />)}</div>
      ) : <Empty title={tab === "past" ? "No past bookings" : "No upcoming bookings"} href="/search" cta="Find a venue" />}
      {pages > 1 && (
        <div className="mt-4 flex justify-center gap-2">
          {p > 1 && <Link href={`/bookings?tab=${tab}&page=${p - 1}`} className="btn-secondary btn-sm">← Previous</Link>}
          <span className="muted self-center">Page {p} of {pages}</span>
          {p < pages && <Link href={`/bookings?tab=${tab}&page=${p + 1}`} className="btn-secondary btn-sm">Next →</Link>}
        </div>
      )}
    </div>
  );
}
