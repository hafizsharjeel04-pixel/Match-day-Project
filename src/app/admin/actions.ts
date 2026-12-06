"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { bool, errorState, num, str, strOrNull } from "@/lib/actions";
import type { ActionState } from "@/lib/types";

async function rpc(fn: string, args: Record<string, unknown>) {
  return (await createClient()).rpc(fn, args);
}
function ok(msg: string, ...paths: string[]): ActionState {
  paths.forEach((p) => revalidatePath(p));
  return { message: msg };
}

export async function setUser(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("admin_set_user", { p_user: str(fd, "user"), p_role: str(fd, "role"), p_active: bool(fd, "active") });
  if (error) return errorState(error);
  return ok("User updated.", "/admin/users");
}

export async function createBusiness(_: ActionState, fd: FormData): Promise<ActionState> {
  const { data, error } = await rpc("admin_create_business", { p_name: str(fd, "name"), p_description: strOrNull(fd, "description") });
  if (error) return errorState(error);
  const owner = strOrNull(fd, "owner");
  if (owner) {
    const { error: e } = await rpc("admin_assign_business", { p_user: owner, p_business: data, p_assign: true });
    if (e) return errorState(e);
  }
  redirect(`/admin/businesses/${data}`);
}

export async function assignAdmin(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("admin_assign_business", { p_user: str(fd, "user"), p_business: str(fd, "business"), p_assign: str(fd, "assign") !== "false" });
  if (error) return errorState(error);
  return ok("Assignment updated.", `/admin/businesses/${str(fd, "business")}`);
}

export async function setBusinessStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("admin_set_business_status", { p_business: str(fd, "business"), p_status: str(fd, "status"), p_reason: strOrNull(fd, "reason") });
  if (error) return errorState(error);
  return ok("Status updated.", `/admin/businesses/${str(fd, "business")}`, "/admin/businesses");
}

export async function setBranchStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("admin_set_branch_status", { p_branch: str(fd, "branch"), p_status: str(fd, "status") });
  if (error) return errorState(error);
  return ok("Branch status updated.", `/admin/businesses/${str(fd, "business")}`);
}

export async function openInVenueDashboard(fd: FormData) {
  (await cookies()).set("md_business", str(fd, "business"), { path: "/", httpOnly: true, sameSite: "lax" });
  redirect("/manage");
}

export async function saveActivity(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const name = str(fd, "name");
  const row = {
    name, slug: (str(fd, "slug") || name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
    icon: strOrNull(fd, "icon"), default_team_size: num(fd, "default_team_size"), is_active: bool(fd, "is_active"),
  };
  const id = strOrNull(fd, "id");
  const { error } = id ? await supabase.from("activities").update(row).eq("id", id) : await supabase.from("activities").insert(row);
  if (error) return errorState(error);
  return ok("Activity saved.", "/admin/catalog");
}

export async function saveArea(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const id = strOrNull(fd, "id");
  const row = { name: str(fd, "name"), is_active: bool(fd, "is_active") };
  const { error } = id ? await supabase.from("areas").update(row).eq("id", id) : await supabase.from("areas").insert(row);
  if (error) return errorState(error);
  return ok("Area saved.", "/admin/catalog");
}

export async function overrideCancel(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("cancel_booking", { p_booking: str(fd, "booking"), p_reason: "[Admin] " + str(fd, "reason") });
  if (error) return errorState(error);
  return ok("Booking cancelled (logged as admin override).", "/admin/bookings");
}

export async function overrideDecide(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("decide_booking", { p_booking: str(fd, "booking"), p_confirm: str(fd, "decision") === "confirm", p_reason: strOrNull(fd, "reason") ? "[Admin] " + str(fd, "reason") : null });
  if (error) return errorState(error);
  return ok("Booking updated (logged).", "/admin/bookings");
}

export async function moderateReview(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("admin_moderate_review", { p_kind: str(fd, "kind"), p_review: str(fd, "review"), p_status: str(fd, "status"), p_reason: str(fd, "reason") });
  if (error) return errorState(error);
  return ok("Review updated.", "/admin/moderation");
}

export async function resolveReport(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("admin_resolve_report", { p_report: str(fd, "report"), p_status: str(fd, "status"), p_note: strOrNull(fd, "note") });
  if (error) return errorState(error);
  return ok("Report updated.", "/admin/moderation");
}

export async function saveSettings(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.from("platform_settings").update({
    hold_minutes: num(fd, "hold_minutes"), max_pending_per_user: num(fd, "max_pending_per_user"),
    invite_link_days: num(fd, "invite_link_days"), updated_at: new Date().toISOString(),
  }).eq("id", 1);
  if (error) return errorState(error);
  return ok("Settings saved.", "/admin/settings");
}
