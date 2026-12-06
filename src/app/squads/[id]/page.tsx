import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { CopyLink } from "@/components/CopyLink";
import { ImageUpload } from "@/components/ImageUpload";
import { Avatar, StatusBadge } from "@/components/ui";
import { fmtDate, fmtDateTime } from "@/lib/format";
import {
  cancelInvitation, createInviteLink, leaveSquad, removeMember, revokeInviteLink, transferCaptaincy, updateSquad,
} from "@/app/actions/user";

export default async function SquadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser();
  const { data: squad } = await supabase.from("squads").select("*").eq("id", id).maybeSingle();
  if (!squad) notFound();
  const isCaptain = squad.captain_id === user.id;

  const [{ data: members }, { data: matches }, { data: links }, { data: pending }, { data: bookings }] = await Promise.all([
    supabase.from("squad_memberships").select("user_id, role, joined_at, profile:profiles(display_name, avatar_url)")
      .eq("squad_id", id).eq("status", "active").order("joined_at"),
    supabase.from("matches").select("id, title, starts_at, status, branch:branches(name)").eq("squad_id", id).order("starts_at", { ascending: false }).limit(20),
    isCaptain ? supabase.from("squad_invites").select("*").eq("squad_id", id).is("revoked_at", null).order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
    isCaptain ? supabase.from("invitations").select("id, kind, created_at, user:profiles!user_id(display_name)").eq("squad_id", id).eq("status", "pending") : Promise.resolve({ data: [] }),
    isCaptain ? supabase.from("bookings").select("id, starts_at, branch:branches(name), matches(id)").eq("user_id", user.id).eq("status", "confirmed").gt("starts_at", new Date().toISOString()).order("starts_at") : Promise.resolve({ data: [] }),
  ]);
  const now = new Date();
  const activeLinks = (links ?? []).filter((l) => (!l.expires_at || new Date(l.expires_at) > now) && (!l.max_uses || l.uses < l.max_uses));
  const freeBookings = (bookings ?? []).filter((b) => !(b.matches as unknown[])?.length);

  return (
    <div className="container-page py-8">
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <Avatar name={squad.name} url={squad.logo_url} size={64} />
        <div className="flex-1">
          <h1 className="h1">{squad.name}</h1>
          {squad.description && <p className="text-slate-600">{squad.description}</p>}
        </div>
        {isCaptain && <Link href="/players" className="btn-secondary">Find players</Link>}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="h2">Matches</h2>
            </div>
            {isCaptain && (
              <div className="mb-4 rounded-xl bg-slate-50 p-3">
                <p className="text-sm font-medium">Create a match from a confirmed booking</p>
                {freeBookings.length ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {freeBookings.map((b) => (
                      <Link key={b.id} href={`/matches/new?squad=${id}&booking=${b.id}`} className="btn-secondary btn-sm">
                        {fmtDateTime(b.starts_at)} · {(b.branch as unknown as { name: string })?.name}
                      </Link>
                    ))}
                  </div>
                ) : <p className="muted mt-1">No confirmed upcoming bookings without a match. <Link href="/search" className="text-brand-700 hover:underline">Book a venue</Link> first.</p>}
              </div>
            )}
            {matches?.length ? (
              <ul className="divide-y divide-slate-100">
                {matches.map((m) => (
                  <li key={m.id}>
                    <Link href={`/matches/${m.id}`} className="flex items-center justify-between py-2 hover:text-brand-700">
                      <span>{m.title || "Match"} · {fmtDateTime(m.starts_at)} · {(m.branch as unknown as { name: string })?.name}</span>
                      <StatusBadge status={m.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="muted">No matches yet.</p>}
          </section>

          <section className="card">
            <h2 className="h2 mb-3">Members ({members?.length ?? 0})</h2>
            <ul className="divide-y divide-slate-100">
              {(members ?? []).map((m) => {
                const p = m.profile as unknown as { display_name: string; avatar_url: string | null };
                return (
                  <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <Link href={`/players/${m.user_id}`} className="flex items-center gap-3 hover:underline">
                      <Avatar name={p.display_name} url={p.avatar_url} size={36} />
                      <span>{p.display_name}</span>
                      {m.role === "captain" && <span className="chip bg-brand-100 text-brand-700">Captain</span>}
                    </Link>
                    <span className="flex items-center gap-2 text-xs text-slate-500">
                      Joined {fmtDate(m.joined_at)}
                      {isCaptain && m.user_id !== user.id && (
                        <>
                          <ActionForm action={transferCaptaincy} confirm={`Make ${p.display_name} the captain? You will become a normal member.`}>
                            <input type="hidden" name="squad" value={id} /><input type="hidden" name="user" value={m.user_id} />
                            <SubmitButton className="btn-ghost btn-sm" pendingText="…">Make captain</SubmitButton>
                          </ActionForm>
                          <ActionForm action={removeMember} confirm={`Remove ${p.display_name} from the squad?`}>
                            <input type="hidden" name="squad" value={id} /><input type="hidden" name="user" value={m.user_id} />
                            <SubmitButton className="btn-ghost btn-sm text-red-600" pendingText="…">Remove</SubmitButton>
                          </ActionForm>
                        </>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <aside className="space-y-6">
          {isCaptain && (
            <section className="card space-y-3">
              <h2 className="h2">Invite links</h2>
              {activeLinks.map((l) => (
                <div key={l.id} className="space-y-1 rounded-lg border border-slate-200 p-3">
                  <CopyLink path={`/squads/join/${l.token}`} />
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Used {l.uses}{l.max_uses ? `/${l.max_uses}` : ""} · {l.expires_at ? `expires ${fmtDate(l.expires_at)}` : "no expiry"}</span>
                    <ActionForm action={revokeInviteLink} confirm="Revoke this link? It will stop working immediately.">
                      <input type="hidden" name="invite" value={l.id} /><input type="hidden" name="squad" value={id} />
                      <SubmitButton className="btn-ghost btn-sm text-red-600" pendingText="…">Revoke</SubmitButton>
                    </ActionForm>
                  </div>
                </div>
              ))}
              <ActionForm action={createInviteLink} className="grid grid-cols-2 gap-2">
                <input type="hidden" name="squad" value={id} />
                <div>
                  <label className="label" htmlFor="days">Expires in</label>
                  <select id="days" name="days" className="input" defaultValue="7">
                    <option value="1">1 day</option><option value="7">7 days</option><option value="30">30 days</option>
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="max_uses">Max uses</label>
                  <input id="max_uses" name="max_uses" type="number" min={1} max={100} className="input" placeholder="Unlimited" />
                </div>
                <SubmitButton className="btn-primary col-span-2" pendingText="Creating…">Create new invite link</SubmitButton>
              </ActionForm>
            </section>
          )}

          {isCaptain && (pending?.length ?? 0) > 0 && (
            <section className="card">
              <h2 className="h2 mb-2">Pending invitations</h2>
              <ul className="space-y-2 text-sm">
                {pending!.map((i) => (
                  <li key={i.id} className="flex items-center justify-between">
                    <span>{(i.user as unknown as { display_name: string })?.display_name} · {i.kind}</span>
                    <ActionForm action={cancelInvitation}>
                      <input type="hidden" name="invitation" value={i.id} />
                      <SubmitButton className="btn-ghost btn-sm" pendingText="…">Cancel</SubmitButton>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {isCaptain ? (
            <details className="card">
              <summary className="cursor-pointer font-semibold">Edit squad</summary>
              <ActionForm action={updateSquad} className="mt-3 space-y-3">
                <input type="hidden" name="squad" value={id} />
                <input name="name" defaultValue={squad.name} required minLength={2} maxLength={60} className="input" aria-label="Squad name" />
                <textarea name="description" defaultValue={squad.description ?? ""} maxLength={500} rows={2} className="input" aria-label="Description" />
                <ImageUpload name="logo_url" userId={user.id} initial={squad.logo_url ? [squad.logo_url] : []} label="Logo" />
                <SubmitButton>Save</SubmitButton>
              </ActionForm>
            </details>
          ) : (
            <ActionForm action={leaveSquad} confirm="Leave this squad?">
              <input type="hidden" name="squad" value={id} />
              <SubmitButton className="btn-secondary w-full text-red-600" pendingText="Leaving…">Leave squad</SubmitButton>
            </ActionForm>
          )}
        </aside>
      </div>
    </div>
  );
}
