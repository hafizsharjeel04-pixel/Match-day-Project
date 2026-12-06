import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireSubAdmin } from "./auth";

export type ManagedBusiness = { id: string; name: string; status: string };

/** Businesses the signed-in Sub-Admin manages, and the one currently selected. */
export async function getManageContext() {
  const s = await requireSubAdmin();
  const { supabase, profile, user } = s;
  let businesses: ManagedBusiness[] = [];
  if (profile.global_role === "super_admin") {
    const { data } = await supabase.from("venue_businesses").select("id, name, status").order("name");
    businesses = data ?? [];
  } else {
    const { data } = await supabase.from("venue_admins").select("business:venue_businesses(id, name, status)").eq("user_id", user.id);
    businesses = (data ?? []).map((r) => r.business as unknown as ManagedBusiness).filter(Boolean);
  }
  const chosen = (await cookies()).get("md_business")?.value;
  const current = businesses.find((b) => b.id === chosen) ?? businesses[0] ?? null;
  return { ...s, businesses, current };
}

export async function requireBusiness() {
  const ctx = await getManageContext();
  if (!ctx.current) redirect("/manage");
  return ctx as typeof ctx & { current: ManagedBusiness };
}
