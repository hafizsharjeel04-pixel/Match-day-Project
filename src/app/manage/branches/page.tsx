import Link from "next/link";
import { requireBusiness } from "@/lib/manage";
import { getAreas } from "@/lib/data";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { StatusBadge } from "@/components/ui";
import { BranchFields } from "../BranchFields";
import { createBranch } from "../actions";

export const metadata = { title: "Branches" };

export default async function BranchesPage() {
  const { supabase, current, user } = await requireBusiness();
  const areas = await getAreas();
  const { data: branches } = await supabase.from("branches").select("id, name, address, status, area:areas(name), courts(count)").eq("business_id", current.id).order("name");
  return (
    <div className="space-y-6">
      <h1 className="h1">Branches & courts</h1>
      <p className="muted">One business can have many branches (locations). Each branch has its own courts, schedules and prices.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {(branches ?? []).map((b) => (
          <Link key={b.id} href={`/manage/branches/${b.id}`} className="card transition hover:shadow-md">
            <div className="flex items-center justify-between"><p className="font-semibold">{b.name}</p><StatusBadge status={b.status} /></div>
            <p className="text-sm text-slate-500">{b.address}, {(b.area as unknown as { name: string })?.name}</p>
            <p className="mt-2 text-sm">{(b.courts as unknown as { count: number }[])?.[0]?.count ?? 0} courts →</p>
          </Link>
        ))}
      </div>
      <details className="card" open={!branches?.length}>
        <summary className="cursor-pointer font-semibold">+ Add a branch</summary>
        <ActionForm action={createBranch} className="mt-4 space-y-4">
          <input type="hidden" name="business" value={current.id} />
          <BranchFields areas={areas} userId={user.id} />
          <SubmitButton pendingText="Creating…">Create branch</SubmitButton>
        </ActionForm>
      </details>
    </div>
  );
}
