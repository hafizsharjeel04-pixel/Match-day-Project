import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Activity, Area } from "./types";

export const getAreas = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.from("areas").select("id, name").eq("is_active", true).order("name");
  return (data ?? []) as Area[];
});

export const getActivities = cache(async (includeInactive = false) => {
  const supabase = await createClient();
  let q = supabase.from("activities").select("id, name, slug, icon, is_active").order("name");
  if (!includeInactive) q = q.eq("is_active", true);
  const { data } = await q;
  return (data ?? []) as Activity[];
});

export type BranchResult = {
  branch_id: string; branch_name: string; business_id: string; business_name: string; address: string;
  area_id: string; area_name: string; photo: string | null; avg_rating: number; review_count: number;
  min_price: number | null; activities: string[] | null; branch_count: number;
};
