import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { ImageUpload } from "@/components/ImageUpload";
import { Avatar, Empty, PageHeader } from "@/components/ui";
import { createSquad } from "@/app/actions/user";

export const metadata = { title: "Squads" };

export default async function SquadsPage() {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("squad_memberships")
    .select("role, squad:squads(id, name, description, logo_url, squad_memberships(count))")
    .eq("user_id", user.id).eq("status", "active");

  type S = { id: string; name: string; description: string | null; logo_url: string | null; squad_memberships: { count: number }[] };
  return (
    <div className="container-page py-8">
      <PageHeader title="Squads" subtitle="Create a squad, share the invite link and organise matches." />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div>
          {data?.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {data.map((m) => {
                const s = m.squad as unknown as S;
                return (
                  <Link key={s.id} href={`/squads/${s.id}`} className="card flex items-center gap-3 transition hover:shadow-md">
                    <Avatar name={s.name} url={s.logo_url} size={48} />
                    <div>
                      <p className="font-semibold">{s.name}</p>
                      <p className="text-sm text-slate-500">{s.squad_memberships?.[0]?.count ?? 0} members{m.role === "captain" ? " · You are captain" : ""}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : <Empty title="You are not in any squad yet" text="Create one, or ask a captain for an invite link." />}
        </div>
        <ActionForm action={createSquad} className="card space-y-4 self-start">
          <p className="h2">Create a squad</p>
          <div>
            <label className="label" htmlFor="name">Squad name</label>
            <input id="name" name="name" required minLength={2} maxLength={60} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="description">Description</label>
            <textarea id="description" name="description" maxLength={500} rows={2} className="input" />
          </div>
          <ImageUpload name="logo_url" userId={user.id} label="Logo (optional)" />
          <SubmitButton pendingText="Creating…">Create squad</SubmitButton>
          <p className="text-xs text-slate-500">You will become the captain.</p>
        </ActionForm>
      </div>
    </div>
  );
}
