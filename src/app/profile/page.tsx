import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getActivities, getAreas } from "@/lib/data";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { ImageUpload } from "@/components/ImageUpload";
import { PageHeader } from "@/components/ui";
import { deactivateAccount, updateProfile } from "@/app/actions/user";

export const metadata = { title: "My profile" };

export default async function ProfilePage() {
  const { profile, user } = await requireUser();
  const [areas, activities] = await Promise.all([getAreas(), getActivities()]);
  return (
    <div className="container-page max-w-3xl py-8">
      <PageHeader title="My profile" subtitle={user.email ?? ""} action={<Link href={`/players/${profile.id}`} className="btn-secondary">View public profile</Link>} />
      <ActionForm action={updateProfile} className="card space-y-5">
        <ImageUpload name="avatar_url" userId={user.id} initial={profile.avatar_url ? [profile.avatar_url] : []} label="Profile photo (optional)" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="display_name">Display name</label>
            <input id="display_name" name="display_name" defaultValue={profile.display_name} required maxLength={60} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="preferred_area_id">Preferred area</label>
            <select id="preferred_area_id" name="preferred_area_id" defaultValue={profile.preferred_area_id ?? ""} className="input">
              <option value="">Not set</option>
              {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
        </div>
        <fieldset>
          <legend className="label">Sports I play</legend>
          <div className="flex flex-wrap gap-2">
            {activities.map((a) => (
              <label key={a.id} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-1.5 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
                <input type="checkbox" name="sports" value={a.id} defaultChecked={profile.sports?.includes(a.id)} className="accent-brand-600" />
                {a.icon} {a.name}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="playing_position">Position <span className="font-normal text-slate-400">(self-reported)</span></label>
            <input id="playing_position" name="playing_position" defaultValue={profile.playing_position ?? ""} maxLength={40} className="input" placeholder="e.g. Goalkeeper" />
          </div>
          <div>
            <label className="label" htmlFor="experience">Experience <span className="font-normal text-slate-400">(self-reported)</span></label>
            <select id="experience" name="experience" defaultValue={profile.experience ?? ""} className="input">
              <option value="">Not set</option>
              <option>Beginner</option><option>Casual</option><option>Intermediate</option><option>Advanced</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="availability_note">Usually available</label>
            <input id="availability_note" name="availability_note" defaultValue={profile.availability_note ?? ""} maxLength={120} className="input" placeholder="e.g. Weeknights after 9pm" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="bio">About me</label>
          <textarea id="bio" name="bio" defaultValue={profile.bio ?? ""} maxLength={500} rows={3} className="input" />
        </div>
        <label className="flex items-start gap-3 rounded-lg bg-slate-50 p-3 text-sm">
          <input type="checkbox" name="discoverable" defaultChecked={profile.discoverable} className="mt-1 accent-brand-600" />
          <span><span className="font-medium">Let captains find me in player search.</span><br />
            <span className="text-slate-500">Your email is never shown. Only your name, photo, area, sports and the fields above are public.</span></span>
        </label>
        <SubmitButton>Save profile</SubmitButton>
      </ActionForm>

      <details className="card mt-6">
        <summary className="cursor-pointer font-semibold text-red-700">Delete my account</summary>
        <p className="mt-2 text-sm text-slate-600">Your profile will be anonymised and hidden, and a deletion request is sent to the MatchDay team. Booking history is kept for venue records.</p>
        <ActionForm action={deactivateAccount} className="mt-3 space-y-2" confirm="Are you sure? This cannot be undone.">
          <label className="label" htmlFor="confirm">Type DELETE to confirm</label>
          <input id="confirm" name="confirm" className="input max-w-xs" />
          <SubmitButton className="btn-danger">Delete account</SubmitButton>
        </ActionForm>
      </details>
    </div>
  );
}
