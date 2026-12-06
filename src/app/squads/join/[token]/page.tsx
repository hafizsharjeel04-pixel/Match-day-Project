import Link from "next/link";
import { getSession } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { joinSquad } from "@/app/actions/user";

export const metadata = { title: "Join squad" };

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { supabase, user } = await getSession();
  const { data } = await supabase.rpc("preview_squad_invite", { p_token: token });
  const invite = data?.[0];
  return (
    <div className="container-page flex justify-center py-16">
      <div className="card w-full max-w-md text-center">
        {!invite || !invite.valid ? (
          <>
            <h1 className="h2">This invite link is invalid or has expired</h1>
            <p className="muted mt-2">Ask your captain for a new link.</p>
          </>
        ) : (
          <>
            <p className="text-sm text-slate-500">You have been invited to join</p>
            <h1 className="h1 mt-1">{invite.squad_name}</h1>
            <p className="muted mt-1">{invite.member_count} member{invite.member_count === 1 ? "" : "s"}</p>
            {invite.description && <p className="mt-3 text-sm">{invite.description}</p>}
            {user ? (
              <ActionForm action={joinSquad} className="mt-6">
                <input type="hidden" name="token" value={token} />
                <SubmitButton className="btn-primary w-full" pendingText="Joining…">Join squad</SubmitButton>
              </ActionForm>
            ) : (
              <div className="mt-6 flex flex-col gap-2">
                <Link href={`/login?next=/squads/join/${token}`} className="btn-primary">Log in to join</Link>
                <Link href="/signup" className="btn-secondary">Create an account</Link>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
