import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { Empty, PageHeader, StatusBadge } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { respondInvitation } from "@/app/actions/user";

export const metadata = { title: "Invitations" };

export default async function InvitationsPage() {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("invitations")
    .select("id, kind, status, message, created_at, squad_id, match_id, squad:squads(name), match:matches(title, starts_at), inviter:profiles!invited_by(display_name)")
    .eq("user_id", user.id).order("created_at", { ascending: false }).limit(50);

  return (
    <div className="container-page max-w-3xl py-8">
      <PageHeader title="Invitations" subtitle="Squad and match invitations from captains." />
      {!data?.length ? <Empty title="No invitations yet" /> : (
        <ul className="space-y-3">
          {data.map((i) => {
            const squad = i.squad as unknown as { name: string } | null;
            const match = i.match as unknown as { title: string | null; starts_at: string } | null;
            const inviter = i.inviter as unknown as { display_name: string } | null;
            return (
              <li key={i.id} className="card">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {i.kind === "squad" ? `Join squad “${squad?.name}”` : `Play in ${match?.title || "a match"} (${squad?.name})`}
                    </p>
                    <p className="text-sm text-slate-600">
                      From {inviter?.display_name ?? "a captain"}{match ? ` · ${fmtDateTime(match.starts_at)}` : ""}
                    </p>
                    {i.message && <p className="mt-2 text-sm italic text-slate-700">“{i.message}”</p>}
                  </div>
                  <StatusBadge status={i.status} />
                </div>
                {i.status === "pending" ? (
                  <div className="mt-3 flex gap-2">
                    <ActionForm action={respondInvitation}>
                      <input type="hidden" name="invitation" value={i.id} />
                      <input type="hidden" name="accept" value="true" />
                      <SubmitButton className="btn-primary btn-sm">Accept</SubmitButton>
                    </ActionForm>
                    <ActionForm action={respondInvitation}>
                      <input type="hidden" name="invitation" value={i.id} />
                      <input type="hidden" name="accept" value="false" />
                      <SubmitButton className="btn-secondary btn-sm">Decline</SubmitButton>
                    </ActionForm>
                  </div>
                ) : i.status === "accepted" && (
                  <Link className="mt-3 inline-block text-sm font-semibold text-brand-700 hover:underline"
                    href={i.kind === "match" ? `/matches/${i.match_id}` : `/squads/${i.squad_id}`}>Open →</Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
