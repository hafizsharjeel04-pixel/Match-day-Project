import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { ReportForm } from "@/components/ReportForm";
import { Avatar, Stars } from "@/components/ui";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { invitePlayer } from "@/app/actions/user";

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser();
  const { data: p } = await supabase.from("profiles").select("id, display_name, avatar_url, playing_position, experience, availability_note, bio, sports, discoverable, is_active, area:areas(name)").eq("id", id).maybeSingle();
  if (!p || !p.is_active) notFound();
  const isMe = p.id === user.id;
  const [{ data: stats }, { data: reviews }, { data: acts }, { data: mySquads }] = await Promise.all([
    supabase.from("player_rating_stats").select("*").eq("user_id", id).maybeSingle(),
    supabase.from("player_reviews").select("id, stars, comment, created_at, reviewer:profiles!reviewer_id(display_name)").eq("target_id", id).eq("status", "visible").order("created_at", { ascending: false }).limit(20),
    supabase.from("activities").select("id, name, icon").in("id", p.sports?.length ? p.sports : ["00000000-0000-0000-0000-000000000000"]),
    supabase.from("squads").select("id, name, matches(id, title, starts_at, status)").eq("captain_id", user.id),
  ]);
  const visible = isMe || p.discoverable;

  return (
    <div className="container-page max-w-3xl py-8">
      <div className="card flex flex-wrap items-center gap-4">
        <Avatar name={p.display_name} url={p.avatar_url} size={80} />
        <div className="flex-1">
          <h1 className="h1">{p.display_name}</h1>
          <Stars value={stats?.avg_rating ?? 0} count={stats?.review_count ?? 0} />
          {visible && <p className="mt-1 text-sm text-slate-600">{[(p.area as unknown as { name: string } | null)?.name, p.playing_position, p.experience].filter(Boolean).join(" · ")}</p>}
        </div>
      </div>

      {visible ? (
        <div className="card mt-4 space-y-3">
          {(acts?.length ?? 0) > 0 && <div className="flex flex-wrap gap-1">{acts!.map((a) => <span key={a.id} className="chip">{a.icon} {a.name}</span>)}</div>}
          {p.availability_note && <p className="text-sm"><span className="font-medium">Usually available:</span> {p.availability_note}</p>}
          {p.bio && <p className="whitespace-pre-line text-sm text-slate-700">{p.bio}</p>}
          <p className="text-xs text-slate-500">Position and experience are self-reported.</p>
        </div>
      ) : <p className="muted mt-4">This player has not made their profile discoverable.</p>}

      {!isMe && (mySquads?.length ?? 0) > 0 && (
        <ActionForm action={invitePlayer} className="card mt-4 space-y-3" resetOnSuccess>
          <p className="h2">Invite {p.display_name}</p>
          <input type="hidden" name="user" value={id} />
          <div>
            <label className="label" htmlFor="target">Invite to</label>
            <select id="target" name="target" className="input" required>
              {mySquads!.map((s) => (
                <optgroup key={s.id} label={s.name}>
                  <option value={`squad:${s.id}`}>Join squad “{s.name}”</option>
                  {((s.matches ?? []) as { id: string; title: string | null; starts_at: string; status: string }[])
                    .filter((m) => m.status === "scheduled" && new Date(m.starts_at) > new Date())
                    .map((m) => <option key={m.id} value={`match:${s.id}:${m.id}`}>Match: {m.title || "Match"} · {fmtDateTime(m.starts_at)}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
          <input name="message" maxLength={300} className="input" placeholder="Message (optional)" />
          <SubmitButton pendingText="Sending…">Send invitation</SubmitButton>
        </ActionForm>
      )}

      <div className="card mt-4">
        <p className="h2">Teammate reviews</p>
        <p className="mt-1 text-xs text-slate-500">Only from players who shared a completed match. Opinions, not verified skill scores.</p>
        {!reviews?.length ? <p className="muted mt-3">No reviews yet.</p> : (
          <ul className="mt-3 space-y-3">
            {reviews.map((r) => (
              <li key={r.id} className="border-t border-slate-100 pt-3 text-sm">
                <div className="flex justify-between"><span className="font-medium">{(r.reviewer as unknown as { display_name: string })?.display_name}</span><span className="text-xs text-slate-500">{fmtDate(r.created_at)}</span></div>
                <p className="text-amber-500">{"★".repeat(r.stars)}<span className="text-slate-300">{"★".repeat(5 - r.stars)}</span></p>
                {r.comment && <p className="text-slate-700">{r.comment}</p>}
                <ReportForm targetType="player_review" targetId={r.id} label="Report review" />
              </li>
            ))}
          </ul>
        )}
      </div>
      {!isMe && <div className="mt-3 px-1"><ReportForm targetType="profile" targetId={id} label="Report this profile" /></div>}
    </div>
  );
}
