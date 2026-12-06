import { requireSuperAdmin } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { saveSettings } from "../actions";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const { supabase } = await requireSuperAdmin();
  const { data: s } = await supabase.from("platform_settings").select("*").eq("id", 1).single();
  return (
    <div className="space-y-4">
      <h1 className="h1">Platform settings</h1>
      <ActionForm action={saveSettings} className="card max-w-xl space-y-4">
        <div>
          <label className="label" htmlFor="hold_minutes">Pending booking hold (minutes)</label>
          <input id="hold_minutes" name="hold_minutes" type="number" min={1} max={1440} defaultValue={s.hold_minutes} className="input max-w-32" />
          <p className="mt-1 text-xs text-slate-500">A new request blocks the slot for this long. If the venue does not decide in time, the request expires and the slot is released.</p>
        </div>
        <div>
          <label className="label" htmlFor="max_pending_per_user">Max pending requests per user</label>
          <input id="max_pending_per_user" name="max_pending_per_user" type="number" min={1} max={100} defaultValue={s.max_pending_per_user} className="input max-w-32" />
          <p className="mt-1 text-xs text-slate-500">Prevents one user from holding many slots at once (abuse protection).</p>
        </div>
        <div>
          <label className="label" htmlFor="invite_link_days">Default invite link expiry (days)</label>
          <input id="invite_link_days" name="invite_link_days" type="number" min={1} max={90} defaultValue={s.invite_link_days} className="input max-w-32" />
        </div>
        <p className="text-xs text-slate-500">Timezone: {s.timezone}</p>
        <SubmitButton>Save settings</SubmitButton>
      </ActionForm>
    </div>
  );
}
