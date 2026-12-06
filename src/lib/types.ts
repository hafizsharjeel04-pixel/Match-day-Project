export type Role = "user" | "sub_admin" | "super_admin";
export type BookingStatus = "pending" | "confirmed" | "rejected" | "cancelled" | "completed" | "expired";
export type SlotStatus = "free" | "held" | "booked" | "closed" | "past";

export type Profile = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  preferred_area_id: string | null;
  sports: string[];
  playing_position: string | null;
  experience: string | null;
  bio: string | null;
  availability_note: string | null;
  discoverable: boolean;
  global_role: Role;
  is_active: boolean;
};

export type ActionState = { error?: string; message?: string; data?: Record<string, unknown> } | null;
export type Area = { id: string; name: string };
export type Activity = { id: string; name: string; slug: string; icon: string | null; is_active: boolean };
