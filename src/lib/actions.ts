import type { ActionState } from "./types";

/** Turns a Supabase/Postgres error into a friendly message. */
export function errorState(err: { message?: string } | null | undefined, fallback = "Something went wrong"): ActionState {
  let msg = err?.message ?? fallback;
  if (msg.includes("row-level security")) msg = "You are not allowed to do that.";
  if (msg.includes("duplicate key")) msg = "This already exists.";
  if (msg.includes("violates check constraint")) msg = "Some values are not valid. Please check the form.";
  if (msg.includes("violates foreign key")) msg = "This item is linked to other records and cannot be removed. Deactivate it instead.";
  return { error: msg };
}

export function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}
export function strOrNull(fd: FormData, key: string) {
  const v = str(fd, key);
  return v === "" ? null : v;
}
export function num(fd: FormData, key: string) {
  const v = str(fd, key);
  return v === "" ? null : Number(v);
}
export function bool(fd: FormData, key: string) {
  return fd.get(key) === "on" || fd.get(key) === "true";
}
