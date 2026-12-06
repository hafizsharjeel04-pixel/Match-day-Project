"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { errorState, str } from "@/lib/actions";
import type { ActionState } from "@/lib/types";

async function origin() {
  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "http";
  return process.env.NEXT_PUBLIC_SITE_URL ?? `${proto}://${h.get("host")}`;
}

function safeNext(next: string) {
  return next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

export async function login(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: str(fd, "email"), password: str(fd, "password") });
  if (error) return { error: error.message === "Invalid login credentials" ? "Email or password is incorrect." : error.message };
  redirect(safeNext(str(fd, "next") || "/dashboard"));
}

export async function signup(_: ActionState, fd: FormData): Promise<ActionState> {
  const name = str(fd, "display_name");
  const password = str(fd, "password");
  if (name.length < 2) return { error: "Please enter your name." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (password !== str(fd, "confirm")) return { error: "Passwords do not match." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: str(fd, "email"),
    password,
    options: { data: { display_name: name }, emailRedirectTo: `${await origin()}/auth/callback?next=/dashboard` },
  });
  if (error) return errorState(error);
  if (data.session) redirect("/dashboard");
  return { message: "Account created! Check your email and click the confirmation link, then log in." };
}

export async function forgotPassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(str(fd, "email"), {
    redirectTo: `${await origin()}/auth/callback?next=/reset-password`,
  });
  if (error) return errorState(error);
  return { message: "If an account exists for that email, a reset link has been sent." };
}

export async function resetPassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const password = str(fd, "password");
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (password !== str(fd, "confirm")) return { error: "Passwords do not match." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return errorState(error);
  redirect("/dashboard");
}
