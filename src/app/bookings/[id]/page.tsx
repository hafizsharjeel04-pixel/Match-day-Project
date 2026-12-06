import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { StarInput } from "@/components/StarInput";
import { Notice, StatusBadge } from "@/components/ui";
import { fmtDate, fmtDateTime, fmtPKR, fmtTimeRange } from "@/lib/format";
import { cancelBooking, submitVenueReview } from "@/app/actions/user";

export const metadata = { title: "Booking details" };

export default async function BookingDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const { id } = await params;
  const { new: isNew } = await searchParams;
  const { supabase, user } = await requireUser();
  await supabase.rpc("refresh_statuses");
  const { data: b } = await supabase.from("bookings")
    .select("*, business:venue_businesses(name), branch:branches(id, name, address, contact_phone, area:areas(name)), court:courts(name, format), activity:activities(name, icon)")
    .eq("id", id).maybeSingle();
  if (!b) notFound();
  const mine = b.user_id === user.id;
  const [{ data: review }, { data: match }, { data: captainOf }] = await Promise.all([
    supabase.from("venue_reviews").select("id, stars, comment, status").eq("booking_id", id).maybeSingle(),
    supabase.from("matches").select("id, title, status").eq("booking_id", id).maybeSingle(),
    supabase.from("squads").select("id, name").eq("captain_id", user.id),
  ]);
  const branch = b.branch as { id: string; name: string; address: string; contact_phone: string | null; area: { name: string } };
  const canCancel = mine && ["pending", "confirmed"].includes(b.status) && new Date(b.starts_at) > new Date();

  return (
    <div className="container-page max-w-3xl py-8">
      {isNew && <div className="mb-4"><Notice kind="success">Request sent! The venue will confirm or reject it. Your slot is held until {fmtDateTime(b.hold_expires_at)}.</Notice></div>}
      <div className="card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-slate-500">Booking #{b.id.slice(0, 8)}</p>
            <h1 className="h1">{b.activity.icon} {b.activity.name} at {b.business.name}</h1>
          </div>
          <StatusBadge status={b.status} />
        </div>
        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="font-medium text-slate-500">Branch</dt><dd><Link className="text-brand-700 hover:underline" href={`/branches/${branch.id}`}>{branch.name}</Link><br />{branch.address}, {branch.area?.name}</dd></div>
          <div><dt className="font-medium text-slate-500">Court</dt><dd>{b.court.name}{b.court.format ? ` · ${b.court.format}` : ""}</dd></div>
          <div><dt className="font-medium text-slate-500">Date</dt><dd>{fmtDate(b.starts_at)}</dd></div>
          <div><dt className="font-medium text-slate-500">Time</dt><dd>{fmtTimeRange(b.starts_at, b.ends_at)}</dd></div>
          <div><dt className="font-medium text-slate-500">Price (at time of request)</dt><dd className="font-semibold">{fmtPKR(b.price)} <span className="font-normal text-slate-500">— pay at venue</span></dd></div>
          {branch.contact_phone && b.status === "confirmed" && <div><dt className="font-medium text-slate-500">Venue phone</dt><dd>{branch.contact_phone}</dd></div>}
          {b.status === "pending" && b.hold_expires_at && <div><dt className="font-medium text-slate-500">Hold expires</dt><dd>{fmtDateTime(b.hold_expires_at)}</dd></div>}
          {b.status_reason && <div className="sm:col-span-2"><dt className="font-medium text-slate-500">Reason / note</dt><dd>{b.status_reason}</dd></div>}
        </dl>
      </div>

      {mine && b.status === "confirmed" && (
        <div className="card mt-4">
          <p className="h2">Squad match</p>
          {match ? (
            <p className="mt-2 text-sm">Linked match: <Link className="font-semibold text-brand-700 hover:underline" href={`/matches/${match.id}`}>{match.title || "Open match"}</Link> <StatusBadge status={match.status} /></p>
          ) : captainOf?.length ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {captainOf.map((s) => <Link key={s.id} className="btn-secondary btn-sm" href={`/matches/new?squad=${s.id}&booking=${b.id}`}>Create match for {s.name}</Link>)}
            </div>
          ) : (
            <p className="muted mt-2">Create a squad to turn this booking into a match and collect RSVPs. <Link className="text-brand-700 hover:underline" href="/squads">Squads →</Link></p>
          )}
        </div>
      )}

      {mine && b.status === "completed" && (
        <div className="card mt-4">
          <p className="h2">Review this venue</p>
          {review ? (
            <p className="mt-2 text-sm">You rated this branch {review.stars} ★{review.comment ? ` — “${review.comment}”` : ""}. {review.status !== "visible" && <StatusBadge status={review.status} />}</p>
          ) : (
            <ActionForm action={submitVenueReview} className="mt-3 space-y-3">
              <input type="hidden" name="booking" value={b.id} />
              <StarInput />
              <div>
                <label className="label" htmlFor="comment">Comment (optional)</label>
                <textarea id="comment" name="comment" maxLength={1000} rows={3} className="input" placeholder="Pitch quality, staff, facilities…" />
              </div>
              <SubmitButton>Submit review</SubmitButton>
            </ActionForm>
          )}
        </div>
      )}

      {canCancel && (
        <div className="card mt-4">
          <p className="h2">Cancel booking</p>
          <ActionForm action={cancelBooking} className="mt-3 space-y-3" confirm="Cancel this booking? This cannot be undone.">
            <input type="hidden" name="booking" value={b.id} />
            <div>
              <label className="label" htmlFor="reason">Reason</label>
              <input id="reason" name="reason" required maxLength={300} className="input" placeholder="e.g. Plans changed" />
            </div>
            <SubmitButton className="btn-danger" pendingText="Cancelling…">Cancel booking</SubmitButton>
          </ActionForm>
        </div>
      )}
      <p className="mt-6 text-sm"><Link href="/bookings" className="text-brand-700 hover:underline">← All bookings</Link></p>
    </div>
  );
}
