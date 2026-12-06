import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Profile } from "./types";

/** Current signed-in user + profile (cached per request). */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { supabase, user: null, profile: null as Profile | null };
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", data.user.id).single();
  return { supabase, user: data.user, profile: profile as Profile | null };
});

export async function requireUser() {
  const s = await getSession();
  if (!s.user || !s.profile) redirect("/login");
  if (!s.profile.is_active) redirect("/login?error=Your account has been deactivated");
  return s as typeof s & { user: NonNullable<typeof s.user>; profile: Profile };
}

export async function requireSuperAdmin() {
  const s = await requireUser();
  if (s.profile.global_role !== "super_admin") redirect("/dashboard");
  return s;
}

export async function requireSubAdmin() {
  const s = await requireUser();
  if (s.profile.global_role !== "sub_admin" && s.profile.global_role !== "super_admin") redirect("/dashboard");
  return s;
}
