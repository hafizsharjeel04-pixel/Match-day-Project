"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { errorState, num, str, strOrNull, bool } from "@/lib/actions";
import { karachiInputToISO } from "@/lib/format";
import type { ActionState } from "@/lib/types";

async function rpc(fn: string, args: Record<string, unknown>) {
  const supabase = await createClient();
  return supabase.rpc(fn, args);
}

// ---------- Profile ----------
export async function updateProfile(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in." };
  const name = str(fd, "display_name");
  if (name.length < 2) return { error: "Name must be at least 2 characters." };
  const { error } = await supabase.from("profiles").update({
    display_name: name,
    avatar_url: strOrNull(fd, "avatar_url"),
    preferred_area_id: strOrNull(fd, "preferred_area_id"),
    sports: fd.getAll("sports").map(String),
    playing_position: strOrNull(fd, "playing_position"),
    experience: strOrNull(fd, "experience"),
    availability_note: strOrNull(fd, "availability_note"),
    bio: strOrNull(fd, "bio"),
    discoverable: bool(fd, "discoverable"),
  }).eq("id", auth.user.id);
  if (error) return errorState(error);
  revalidatePath("/", "layout");
  return { message: "Profile saved." };
}

export async function deactivateAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  if (str(fd, "confirm") !== "DELETE") return { error: 'Type DELETE to confirm.' };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in." };
  // Hide the profile from discovery and request deletion; booking history is kept for venue records (SRS 10).
  const { error } = await supabase.from("profiles").update({ discoverable: false, bio: null, avatar_url: null, display_name: "Deleted user" }).eq("id", auth.user.id);
  if (error) return errorState(error);
  await supabase.from("reports").insert({ reporter_id: auth.user.id, target_type: "profile", target_id: auth.user.id, reason: "other", details: "ACCOUNT DELETION REQUEST" });
  await supabase.auth.signOut();
  redirect("/?deleted=1");
}

// ---------- Bookings ----------
export async function cancelBooking(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("cancel_booking", { p_booking: str(fd, "booking"), p_reason: str(fd, "reason") });
  if (error) return errorState(error);
  revalidatePath("/bookings");
  return { message: "Booking cancelled." };
}

export async function submitVenueReview(_: ActionState, fd: FormData): Promise<ActionState> {
  const stars = num(fd, "stars");
  if (!stars || stars < 1 || stars > 5) return { error: "Please choose 1 to 5 stars." };
  const { error } = await rpc("submit_venue_review", { p_booking: str(fd, "booking"), p_stars: stars, p_comment: str(fd, "comment") });
  if (error) return errorState(error);
  revalidatePath(`/bookings/${str(fd, "booking")}`);
  return { message: "Thanks for your review!" };
}

// ---------- Squads ----------
export async function createSquad(_: ActionState, fd: FormData): Promise<ActionState> {
  const { data, error } = await rpc("create_squad", {
    p_name: str(fd, "name"), p_description: strOrNull(fd, "description"), p_logo_url: strOrNull(fd, "logo_url"),
  });
  if (error) return errorState(error);
  redirect(`/squads/${data}`);
}

export async function updateSquad(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const id = str(fd, "squad");
  const { error } = await supabase.from("squads").update({
    name: str(fd, "name"), description: strOrNull(fd, "description"), logo_url: strOrNull(fd, "logo_url"),
  }).eq("id", id);
  if (error) return errorState(error);
  revalidatePath(`/squads/${id}`);
  return { message: "Squad updated." };
}

export async function createInviteLink(_: ActionState, fd: FormData): Promise<ActionState> {
  const { data, error } = await rpc("create_squad_invite", {
    p_squad: str(fd, "squad"), p_days: num(fd, "days"), p_max_uses: num(fd, "max_uses"),
  });
  if (error) return errorState(error);
  revalidatePath(`/squads/${str(fd, "squad")}`);
  return { message: "Invite link created.", data: { token: data } };
}

export async function revokeInviteLink(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("revoke_squad_invite", { p_invite: str(fd, "invite") });
  if (error) return errorState(error);
  revalidatePath(`/squads/${str(fd, "squad")}`);
  return { message: "Link revoked." };
}

export async function joinSquad(_: ActionState, fd: FormData): Promise<ActionState> {
  const { data, error } = await rpc("join_squad", { p_token: str(fd, "token") });
  if (error) return errorState(error);
  redirect(`/squads/${data}`);
}

export async function removeMember(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("remove_squad_member", { p_squad: str(fd, "squad"), p_user: str(fd, "user") });
  if (error) return errorState(error);
  revalidatePath(`/squads/${str(fd, "squad")}`);
  return { message: "Member removed." };
}

export async function transferCaptaincy(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("transfer_captaincy", { p_squad: str(fd, "squad"), p_new_captain: str(fd, "user") });
  if (error) return errorState(error);
  revalidatePath(`/squads/${str(fd, "squad")}`);
  return { message: "Captaincy transferred." };
}

export async function leaveSquad(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("leave_squad", { p_squad: str(fd, "squad") });
  if (error) return errorState(error);
  redirect("/squads");
}

// ---------- Matches ----------
export async function createMatch(_: ActionState, fd: FormData): Promise<ActionState> {
  const { data, error } = await rpc("create_match", {
    p_squad: str(fd, "squad"), p_booking: str(fd, "booking"), p_title: strOrNull(fd, "title"), p_notes: strOrNull(fd, "notes"),
    p_team_size: num(fd, "team_size"), p_rsvp_deadline: karachiInputToISO(str(fd, "rsvp_deadline")),
  });
  if (error) return errorState(error);
  redirect(`/matches/${data}`);
}

export async function updateMatch(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("update_match", {
    p_match: str(fd, "match"), p_title: strOrNull(fd, "title"), p_notes: strOrNull(fd, "notes"),
    p_team_size: num(fd, "team_size"), p_rsvp_deadline: karachiInputToISO(str(fd, "rsvp_deadline")),
  });
  if (error) return errorState(error);
  revalidatePath(`/matches/${str(fd, "match")}`);
  return { message: "Match updated." };
}

export async function cancelMatch(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("cancel_match", { p_match: str(fd, "match") });
  if (error) return errorState(error);
  revalidatePath(`/matches/${str(fd, "match")}`);
  return { message: "Match cancelled." };
}

export async function setRsvp(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("set_rsvp", { p_match: str(fd, "match"), p_response: str(fd, "response") });
  if (error) return errorState(error);
  revalidatePath(`/matches/${str(fd, "match")}`);
  return { message: "RSVP saved." };
}

export async function submitPlayerReview(_: ActionState, fd: FormData): Promise<ActionState> {
  const stars = num(fd, "stars");
  if (!stars || stars < 1 || stars > 5) return { error: "Please choose 1 to 5 stars." };
  const { error } = await rpc("submit_player_review", {
    p_match: str(fd, "match"), p_target: str(fd, "target"), p_stars: stars, p_comment: str(fd, "comment"),
  });
  if (error) return errorState(error);
  revalidatePath(`/matches/${str(fd, "match")}`);
  return { message: "Rating saved." };
}

// ---------- Invitations ----------
export async function invitePlayer(_: ActionState, fd: FormData): Promise<ActionState> {
  const target = str(fd, "target"); // "squad:<id>" or "match:<squadId>:<matchId>"
  const [kind, squad, match] = target.split(":");
  if (!squad) return { error: "Choose a squad or match." };
  const { error } = await rpc("invite_player", {
    p_user: str(fd, "user"), p_squad: squad, p_match: kind === "match" ? match : null, p_message: strOrNull(fd, "message"),
  });
  if (error) return errorState(error);
  return { message: "Invitation sent." };
}

export async function respondInvitation(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("respond_invitation", { p_invitation: str(fd, "invitation"), p_accept: str(fd, "accept") === "true" });
  if (error) return errorState(error);
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/invitations");
  return { message: str(fd, "accept") === "true" ? "Invitation accepted." : "Invitation declined." };
}

export async function cancelInvitation(_: ActionState, fd: FormData): Promise<ActionState> {
  const { error } = await rpc("cancel_invitation", { p_invitation: str(fd, "invitation") });
  if (error) return errorState(error);
  revalidatePath("/squads");
  return { message: "Invitation cancelled." };
}

// ---------- Notifications ----------
export async function markAllRead(): Promise<void> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", auth.user.id).is("read_at", null);
  revalidatePath("/", "layout");
}
