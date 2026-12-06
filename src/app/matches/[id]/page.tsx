import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { StarInput } from "@/components/StarInput";
import { Avatar, StatusBadge } from "@/components/ui";
import { fmtDate, fmtDateTime, fmtTimeRange, isoToKarachiInput } from "@/lib/format";
import { cancelMatch, setRsvp, submitPlayerReview, updateMatch } from "@/app/actions/user";

export default async function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser();
  await supabase.rpc("refresh_statuses");
  const { data: m } = await supabase.from("matches")
    .select("*, squad:squads(id, name, captain_id), activity:activities(name, icon), branch:branches(id, name, address), court:courts(name)")
    .eq("id", id).maybeSingle();
  if (!m) notFound();

  const [{ data: rsvps }, { data: members }, { data: rateable }] = await Promise.all([
    supabase.from("rsvps").select("user_id, response, updated_at, profile:profiles(display_name, avatar_url)").eq("match_id", id),
    supabase.from("squad_memberships").select("user_id, profile:profiles(display_name, avatar_url)").eq("squad_id", m.squad.id).eq("status", "active"),
    supabase.rpc("rateable_players", { p_match: id }),
  ]);
  const isCaptain = m.squad.captain_id === user.id;
  const mine = rsvps?.find((r) => r.user_id === user.id)?.response;
  const counts = { in: 0, out: 0, maybe: 0 } as Record<string, number>;
  (rsvps ?? []).forEach((r) => counts[r.response]++);
  const responded = new Set((rsvps ?? []).map((r) => r.user_id));
  const noReply = (members ?? []).filter((x) => !responded.has(x.user_id));
  const deadline = m.rsvp_deadline ?? m.starts_at;
  const open = m.status === "scheduled" && new Date(deadline) > new Date();
  type P = { display_name: string; avatar_url: string | null };

  return (
    <div className="container-page py-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500"><Link href={`/squads/${m.squad.id}`} className="hover:underline">{m.squad.name}</Link></p>
          <h1 className="h1">{m.title || `${m.activity.name} match`}</h1>
          <p className="mt-1 text-slate-600">{m.activity.icon} {m.activity.name} · {fmtDate(m.starts_at)} · {fmtTimeRange(m.starts_at, m.ends_at)}</p>
          <p className="text-slate-600"><Link href={`/branches/${m.branch.id}`} className="hover:underline">{m.branch.name}</Link> · {m.court.name} · {m.branch.address}</p>
        </div>
        <StatusBadge status={m.status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="grid grid-cols-3 gap-3">
            {[["in", "In", "text-brand-700 bg-brand-50"], ["maybe", "Maybe", "text-amber-800 bg-amber-50"], ["out", "Out", "text-slate-700 bg-slate-100"]].map(([k, label, cls]) => (
              <div key={k} className={`rounded-2xl p-4 text-center ${cls}`}>
                <p className="text-3xl font-bold">{counts[k]}</p>
                <p className="text-sm font-semibold">{label}</p>
              </div>
            ))}
          </section>
          {m.team_size && <p className="text-sm text-slate-600">{counts.in} of {m.team_size} players confirmed{counts.in < m.team_size && isCaptain ? <> · <Link href="/players" className="font-semibold text-brand-700 hover:underline">find more players</Link></> : ""}</p>}

          <section className="card">
            <h2 className="h2 mb-3">Who&apos;s coming</h2>
            <ul className="divide-y divide-slate-100">
              {(rsvps ?? []).sort((a, b) => a.response.localeCompare(b.response)).map((r) => {
                const p = r.profile as unknown as P;
                return (
                  <li key={r.user_id} className="flex items-center justify-between py-2">
                    <Link href={`/players/${r.user_id}`} className="flex items-center gap-3 hover:underline"><Avatar name={p.display_name} url={p.avatar_url} size={32} />{p.display_name}</Link>
                    <span className={`chip ${r.response === "in" ? "bg-brand-100 text-brand-700" : r.response === "maybe" ? "bg-amber-100 text-amber-800" : ""}`}>{r.response.toUpperCase()}</span>
                  </li>
                );
              })}
              {noReply.map((x) => (
                <li key={x.user_id} className="flex items-center justify-between py-2 text-slate-500">
                  <span className="flex items-center gap-3"><Avatar name={(x.profile as unknown as P).display_name} url={(x.profile as unknown as P).avatar_url} size={32} />{(x.profile as unknown as P).display_name}</span>
                  <span className="text-xs">No reply</span>
                </li>
              ))}
            </ul>
          </section>

          {m.notes && <section className="card"><h2 className="h2 mb-2">Notes</h2><p className="whitespace-pre-line text-sm">{m.notes}</p></section>}

          {m.status === "completed" && (
            <section className="card">
              <h2 className="h2">Rate your teammates</h2>
              <p className="muted mt-1">Only players who were “In” for this completed match can rate each other. Ratings are opinions, not skill scores.</p>
              {!rateable?.length ? <p className="muted mt-3">No one to rate (you need to have been “In” yourself).</p> : (
                <ul className="mt-3 space-y-4">
                  {rateable.map((p: { user_id: string; display_name: string; already_rated: boolean }) => (
                    <li key={p.user_id} className="rounded-xl border border-slate-200 p-3">
                      <p className="font-medium">{p.display_name}</p>
                      {p.already_rated ? <p className="text-sm text-brand-700">Rated ✓</p> : (
                        <ActionForm action={submitPlayerReview} className="mt-2 space-y-2">
                          <input type="hidden" name="match" value={id} /><input type="hidden" name="target" value={p.user_id} />
                          <StarInput />
                          <input name="comment" maxLength={500} className="input" placeholder="Comment (optional) — e.g. great teamwork, always on time" />
                          <SubmitButton className="btn-primary btn-sm">Submit rating</SubmitButton>
                        </ActionForm>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="card">
            <h2 className="h2">Your RSVP</h2>
            <p className="muted mt-1">{open ? `Open until ${fmtDateTime(deadline)}` : "RSVP is closed."}</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {(["in", "maybe", "out"] as const).map((r) => (
                <ActionForm key={r} action={setRsvp}>
                  <input type="hidden" name="match" value={id} /><input type="hidden" name="response" value={r} />
                  <SubmitButton disabled={!open} className={`${mine === r ? "btn-primary" : "btn-secondary"} w-full`} pendingText="…" aria-pressed={mine === r}>
                    {r === "in" ? "In ✓" : r === "maybe" ? "Maybe" : "Out ✕"}
                  </SubmitButton>
                </ActionForm>
              ))}
            </div>
          </section>

          {isCaptain && m.status === "scheduled" && (
            <details className="card">
              <summary className="cursor-pointer font-semibold">Edit match</summary>
              <ActionForm action={updateMatch} className="mt-3 space-y-3">
                <input type="hidden" name="match" value={id} />
                <div><label className="label" htmlFor="title">Title</label><input id="title" name="title" defaultValue={m.title ?? ""} maxLength={80} className="input" /></div>
                <div><label className="label" htmlFor="team_size">Players needed</label><input id="team_size" name="team_size" type="number" min={1} max={50} defaultValue={m.team_size ?? ""} className="input" /></div>
                <div><label className="label" htmlFor="rsvp_deadline">RSVP deadline</label><input id="rsvp_deadline" name="rsvp_deadline" type="datetime-local" defaultValue={isoToKarachiInput(m.rsvp_deadline)} max={isoToKarachiInput(m.starts_at)} className="input" /></div>
                <div><label className="label" htmlFor="notes">Notes</label><textarea id="notes" name="notes" defaultValue={m.notes ?? ""} maxLength={500} rows={3} className="input" /></div>
                <SubmitButton>Save changes</SubmitButton>
              </ActionForm>
              <ActionForm action={cancelMatch} className="mt-4 border-t border-slate-100 pt-4" confirm="Cancel this match? Players will be notified. (The venue booking is not cancelled.)">
                <input type="hidden" name="match" value={id} />
                <SubmitButton className="btn-danger btn-sm">Cancel match</SubmitButton>
              </ActionForm>
            </details>
          )}
        </aside>
      </div>
    </div>
  );
}
