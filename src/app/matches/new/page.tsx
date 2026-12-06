import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { Notice, PageHeader } from "@/components/ui";
import { fmtDateTime, fmtTimeRange, isoToKarachiInput } from "@/lib/format";
import { createMatch } from "@/app/actions/user";

export const metadata = { title: "New match" };

export default async function NewMatchPage({ searchParams }: { searchParams: Promise<{ squad?: string; booking?: string }> }) {
  const { squad, booking } = await searchParams;
  const { supabase, user } = await requireUser();
  const [{ data: squads }, { data: bookings }] = await Promise.all([
    supabase.from("squads").select("id, name").eq("captain_id", user.id),
    supabase.from("bookings").select("id, starts_at, ends_at, activity:activities(name, default_team_size), branch:branches(name), court:courts(name), matches(id)")
      .eq("user_id", user.id).eq("status", "confirmed").gt("starts_at", new Date().toISOString()).order("starts_at"),
  ]);
  const usable = (bookings ?? []).filter((b) => !(b.matches as unknown[])?.length);
  const selected = usable.find((b) => b.id === booking);

  if (!squads?.length) return (
    <div className="container-page max-w-2xl py-8"><Notice>You need to be a squad captain to create matches. <Link href="/squads" className="font-semibold underline">Create a squad</Link></Notice></div>
  );
  if (!usable.length) return (
    <div className="container-page max-w-2xl py-8"><Notice>A match must be linked to one of your confirmed upcoming bookings. <Link href="/search" className="font-semibold underline">Book a venue</Link> and wait for the venue to confirm.</Notice></div>
  );

  return (
    <div className="container-page max-w-2xl py-8">
      <PageHeader title="Create a match" subtitle="Squad members will be notified and can RSVP In, Out or Maybe." />
      <ActionForm action={createMatch} className="card space-y-4">
        <div>
          <label className="label" htmlFor="squad">Squad</label>
          <select id="squad" name="squad" defaultValue={squad ?? squads[0].id} className="input" required>
            {squads.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="booking">Confirmed booking</label>
          <select id="booking" name="booking" defaultValue={selected?.id ?? usable[0].id} className="input" required>
            {usable.map((b) => (
              <option key={b.id} value={b.id}>
                {fmtDateTime(b.starts_at)} ({fmtTimeRange(b.starts_at, b.ends_at)}) · {(b.activity as unknown as { name: string }).name} · {(b.branch as unknown as { name: string }).name} · {(b.court as unknown as { name: string }).name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="title">Title</label>
            <input id="title" name="title" maxLength={80} className="input" placeholder="e.g. Friday night futsal" />
          </div>
          <div>
            <label className="label" htmlFor="team_size">Players needed</label>
            <input id="team_size" name="team_size" type="number" min={1} max={50} className="input"
              defaultValue={((selected ?? usable[0]).activity as unknown as { default_team_size: number | null }).default_team_size ?? undefined} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="rsvp_deadline">RSVP deadline (optional)</label>
          <input id="rsvp_deadline" name="rsvp_deadline" type="datetime-local" className="input max-w-xs"
            max={isoToKarachiInput((selected ?? usable[0]).starts_at)} />
          <p className="mt-1 text-xs text-slate-500">Pakistan time. If empty, players can RSVP until the match starts.</p>
        </div>
        <div>
          <label className="label" htmlFor="notes">Notes</label>
          <textarea id="notes" name="notes" maxLength={500} rows={3} className="input" placeholder="Kit colour, who brings the ball, split of costs…" />
        </div>
        <SubmitButton pendingText="Creating…">Create match</SubmitButton>
      </ActionForm>
    </div>
  );
}
