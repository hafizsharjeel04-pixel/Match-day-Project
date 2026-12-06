"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { errorState, str } from "@/lib/actions";
import type { ActionState } from "@/lib/types";

export async function createBooking(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in to book." };
  const { data, error } = await supabase.rpc("create_booking", {
    p_court: str(fd, "court"), p_activity: str(fd, "activity"), p_starts_at: str(fd, "starts_at"),
  });
  if (error) return errorState(error);
  redirect(`/bookings/${data}?new=1`);
}

export async function reportContent(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in to report." };
  const { error } = await supabase.from("reports").insert({
    reporter_id: auth.user.id, target_type: str(fd, "target_type"), target_id: str(fd, "target_id"),
    reason: str(fd, "reason"), details: str(fd, "details") || null,
  });
  if (error) return errorState(error);
  revalidatePath("/admin/moderation");
  return { message: "Thanks — the report was sent to the MatchDay team." };
}

export async function respondToReview(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_to_venue_review", { p_review: str(fd, "review"), p_response: str(fd, "response") });
  if (error) return errorState(error);
  revalidatePath("/manage/reviews");
  return { message: "Response saved." };
}
