import { requireBusiness } from "@/lib/manage";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { ImageUpload } from "@/components/ImageUpload";
import { StatusBadge } from "@/components/ui";
import { submitForApproval, updateBusiness } from "../actions";

export const metadata = { title: "Business profile" };

export default async function BusinessPage() {
  const { supabase, current, user } = await requireBusiness();
  const { data: b } = await supabase.from("venue_businesses").select("*").eq("id", current.id).single();
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2"><h1 className="h1">Business profile</h1><StatusBadge status={b.status} /></div>
      {b.status_reason && <p className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Note from MatchDay: {b.status_reason}</p>}
      <ActionForm action={updateBusiness} className="card space-y-4">
        <input type="hidden" name="business" value={b.id} />
        <div><label className="label" htmlFor="name">Business name</label><input id="name" name="name" defaultValue={b.name} required minLength={2} maxLength={100} className="input" /></div>
        <div><label className="label" htmlFor="description">Description</label><textarea id="description" name="description" defaultValue={b.description ?? ""} rows={5} maxLength={2000} className="input" /></div>
        <ImageUpload name="logo_url" userId={user.id} initial={b.logo_url ? [b.logo_url] : []} label="Logo" />
        <SubmitButton>Save</SubmitButton>
      </ActionForm>
      {b.status === "draft" && (
        <ActionForm action={submitForApproval} className="card" confirm="Submit your venue for approval?">
          <input type="hidden" name="business" value={b.id} />
          <p className="h2">Ready to go live?</p>
          <p className="muted mt-1">Make sure at least one branch has courts and a weekly schedule. The Super Admin will review and publish it.</p>
          <SubmitButton className="btn-primary mt-3">Submit for approval</SubmitButton>
        </ActionForm>
      )}
      {b.status === "pending" && <p className="card text-sm">Your venue is waiting for Super Admin approval.</p>}
    </div>
  );
}
