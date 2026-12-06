import { ImageUpload } from "@/components/ImageUpload";
import type { Area } from "@/lib/types";

type B = { name?: string; address?: string; area_id?: string; contact_phone?: string | null; contact_email?: string | null;
  hours_note?: string | null; facilities?: string[]; photos?: string[]; latitude?: number | null; longitude?: number | null };

export function BranchFields({ areas, userId, b = {} }: { areas: Area[]; userId: string; b?: B }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div><label className="label" htmlFor="name">Branch name</label><input id="name" name="name" defaultValue={b.name} required minLength={2} maxLength={100} className="input" placeholder="e.g. DHA Phase 6" /></div>
      <div><label className="label" htmlFor="area_id">Area</label>
        <select id="area_id" name="area_id" defaultValue={b.area_id ?? ""} required className="input">
          <option value="" disabled>Choose area</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="address">Address</label><input id="address" name="address" defaultValue={b.address} required minLength={3} maxLength={300} className="input" /></div>
      <div><label className="label" htmlFor="contact_phone">Contact phone</label><input id="contact_phone" name="contact_phone" defaultValue={b.contact_phone ?? ""} maxLength={30} className="input" /></div>
      <div><label className="label" htmlFor="contact_email">Contact email</label><input id="contact_email" name="contact_email" type="email" defaultValue={b.contact_email ?? ""} maxLength={120} className="input" /></div>
      <div><label className="label" htmlFor="hours_note">Hours note</label><input id="hours_note" name="hours_note" defaultValue={b.hours_note ?? ""} maxLength={200} className="input" placeholder="e.g. Open till 3am on weekends" /></div>
      <div><label className="label" htmlFor="facilities">Facilities <span className="font-normal text-slate-400">(comma separated)</span></label>
        <input id="facilities" name="facilities" defaultValue={(b.facilities ?? []).join(", ")} className="input" placeholder="Parking, Washrooms, Floodlights" /></div>
      <div><label className="label" htmlFor="latitude">Latitude (optional)</label><input id="latitude" name="latitude" type="number" step="any" defaultValue={b.latitude ?? ""} className="input" /></div>
      <div><label className="label" htmlFor="longitude">Longitude (optional)</label><input id="longitude" name="longitude" type="number" step="any" defaultValue={b.longitude ?? ""} className="input" /></div>
      <div className="sm:col-span-2"><ImageUpload name="photos" userId={userId} initial={b.photos ?? []} multiple label="Photos (up to 8)" /></div>
    </div>
  );
}
