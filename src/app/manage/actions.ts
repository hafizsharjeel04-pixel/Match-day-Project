"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { bool, errorState, num, str, strOrNull } from "@/lib/actions";
import { karachiInputToISO } from "@/lib/format";
import type { ActionState } from "@/lib/types";

function parseList(v: string) {
  try { const a = JSON.parse(v); return Array.isArray(a) ? a.map(String) : []; } catch { return []; }
}
function done(msg: string, ...paths: string[]): ActionState {
  paths.forEach((p) => revalidatePath(p));
  revalidatePath("/manage", "layout");
  return { message: msg };
}

export async function switchBusiness(fd: FormData) {
  (await cookies()).set("md_business", str(fd, "business"), { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  redirect("/manage");
}

// ---------- Business ----------
export async function updateBusiness(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.from("venue_businesses").update({
    name: str(fd, "name"), description: strOrNull(fd, "description"), logo_url: strOrNull(fd, "logo_url"),
  }).eq("id", str(fd, "business"));
  if (error) return errorState(error);
  return done("Business profile saved.", "/manage/business");
}

export async function submitForApproval(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.from("venue_businesses").update({ status: "pending" }).eq("id", str(fd, "business"));
  if (error) return errorState(error);
  return done("Submitted! The MatchDay team will review and publish your venue.", "/manage/business");
}

// ---------- Branches ----------
function branchFields(fd: FormData) {
  return {
    name: str(fd, "name"), address: str(fd, "address"), area_id: str(fd, "area_id"),
    contact_phone: strOrNull(fd, "contact_phone"), contact_email: strOrNull(fd, "contact_email"),
    hours_note: strOrNull(fd, "hours_note"),
    facilities: str(fd, "facilities").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 20),
    photos: parseList(str(fd, "photos")),
    latitude: num(fd, "latitude"), longitude: num(fd, "longitude"),
  };
}

export async function createBranch(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("branches").insert({ business_id: str(fd, "business"), ...branchFields(fd) }).select("id").single();
  if (error) return errorState(error);
  redirect(`/manage/branches/${data.id}`);
}

export async function updateBranch(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const id = str(fd, "branch");
  const { error } = await supabase.from("branches").update({ ...branchFields(fd), status: str(fd, "status") }).eq("id", id);
  if (error) return errorState(error);
  return done("Branch saved.", `/manage/branches/${id}`);
}

// ---------- Courts ----------
export async function createCourt(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const activities = fd.getAll("activities").map(String);
  if (!activities.length) return { error: "Select at least one activity for this court." };
  const { data, error } = await supabase.from("courts").insert({
    branch_id: str(fd, "branch"), name: str(fd, "name"), format: strOrNull(fd, "format"),
    capacity: num(fd, "capacity"), is_indoor: bool(fd, "is_indoor"),
  }).select("id").single();
  if (error) return errorState(error);
  const { error: e2 } = await supabase.from("court_activities").insert(activities.map((a) => ({ court_id: data.id, activity_id: a })));
  if (e2) return errorState(e2);
  redirect(`/manage/courts/${data.id}?new=1`);
}

export async function updateCourt(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const id = str(fd, "court");
  const activities = fd.getAll("activities").map(String);
  if (!activities.length) return { error: "Select at least one activity for this court." };
  const { error } = await supabase.from("courts").update({
    name: str(fd, "name"), format: strOrNull(fd, "format"), capacity: num(fd, "capacity"),
    is_indoor: bool(fd, "is_indoor"), is_active: bool(fd, "is_active"),
  }).eq("id", id);
  if (error) return errorState(error);
  const { data: existing } = await supabase.from("court_activities").select("activity_id").eq("court_id", id);
  const have = new Set((existing ?? []).map((x) => x.activity_id));
  const toAdd = activities.filter((a) => !have.has(a));
  const toRemove = [...have].filter((a) => !activities.includes(a));
  if (toAdd.length) {
    const { error: e } = await supabase.from("court_activities").insert(toAdd.map((a) => ({ court_id: id, activity_id: a })));
    if (e) return errorState(e);
  }
  if (toRemove.length) {
    const { error: e } = await supabase.from("court_activities").delete().eq("court_id", id).in("activity_id", toRemove);
    if (e) return errorState(e);
  }
  return done("Court saved. Existing bookings are not changed.", `/manage/courts/${id}`);
}

export async function deleteCourt(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const id = str(fd, "court");
  const branch = str(fd, "branch");
  const { error } = await supabase.from("courts").delete().eq("id", id);
  if (error) return errorState(error, "This court has bookings, so it cannot be deleted. Mark it inactive instead.");
  redirect(`/manage/branches/${branch}`);
}

// ---------- Schedule ----------
export async function addRules(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const court = str(fd, "court");
  const days = fd.getAll("days").map(Number);
  if (!days.length) return { error: "Choose at least one day." };
  const open = str(fd, "open_time"), close = str(fd, "close_time");
  if (!open || !close) return { error: "Opening and closing time are required." };
  const slot = num(fd, "slot_minutes") ?? 60;
  const price = num(fd, "price");
  if (price === null || price < 0) return { error: "Enter a valid price." };
  // Reject overlapping rules on the same day
  const { data: existing } = await supabase.from("availability_rules").select("day_of_week, open_time, close_time").eq("court_id", court).in("day_of_week", days);
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const span = (o: string, c: string) => { const a = toMin(o); let b = toMin(c); if (b <= a) b += 1440; return [a, b]; };
  const [na, nb] = span(open, close);
  if ((nb - na) < slot) return { error: "Opening hours must be at least one slot long." };
  for (const r of existing ?? []) {
    const [a, b] = span(r.open_time, r.close_time);
    if (na < b && a < nb) return { error: "These hours overlap an existing schedule on one of the chosen days. Delete it first." };
  }
  const { error } = await supabase.from("availability_rules").insert(days.map((d) => ({
    court_id: court, day_of_week: d, open_time: open, close_time: close, slot_minutes: slot, price,
  })));
  if (error) return errorState(error);
  return done("Schedule added. It applies to new bookings only.", `/manage/courts/${court}`);
}

export async function deleteRule(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.from("availability_rules").delete().eq("id", str(fd, "rule"));
  if (error) return errorState(error);
  return done("Schedule removed. Confirmed bookings are unaffected.", `/manage/courts/${str(fd, "court")}`);
}

export async function addClosure(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const starts = karachiInputToISO(str(fd, "starts_at")), ends = karachiInputToISO(str(fd, "ends_at"));
  if (!starts || !ends || ends <= starts) return { error: "End must be after start." };
  const branch = str(fd, "branch");
  const { data: auth } = await supabase.auth.getUser();
  const { error } = await supabase.from("availability_exceptions").insert({
    branch_id: branch, court_id: strOrNull(fd, "court"), starts_at: starts, ends_at: ends, reason: strOrNull(fd, "reason"), created_by: auth.user?.id,
  });
  if (error) return errorState(error);
  return done("Closure added. Check the bookings page for any confirmed bookings in this period.", `/manage/branches/${branch}`, `/manage/courts/${str(fd, "court")}`);
}

export async function deleteClosure(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.from("availability_exceptions").delete().eq("id", str(fd, "closure"));
  if (error) return errorState(error);
  return done("Closure removed.", `/manage/branches/${str(fd, "branch")}`);
}

// ---------- Bookings ----------
export async function decideBooking(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const confirm = str(fd, "decision") === "confirm";
  const { error } = await supabase.rpc("decide_booking", { p_booking: str(fd, "booking"), p_confirm: confirm, p_reason: strOrNull(fd, "reason") });
  if (error) return errorState(error);
  return done(confirm ? "Booking confirmed." : "Booking rejected.", "/manage/bookings");
}

export async function venueCancelBooking(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_booking", { p_booking: str(fd, "booking"), p_reason: str(fd, "reason") });
  if (error) return errorState(error);
  return done("Booking cancelled and customer notified.", "/manage/bookings");
}
