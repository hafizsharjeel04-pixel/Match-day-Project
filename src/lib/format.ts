export const TZ = "Asia/Karachi";

export function fmtDateTime(iso: string | Date) {
  return new Date(iso).toLocaleString("en-PK", {
    timeZone: TZ, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
  });
}
export function fmtDate(iso: string | Date) {
  return new Date(iso).toLocaleDateString("en-PK", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", year: "numeric" });
}
export function fmtTime(iso: string | Date) {
  return new Date(iso).toLocaleTimeString("en-PK", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
}
export function fmtTimeRange(a: string, b: string) {
  return `${fmtTime(a)} – ${fmtTime(b)}`;
}
export function fmtPKR(n: number | string | null | undefined) {
  if (n === null || n === undefined || n === "") return "—";
  return "Rs " + Number(n).toLocaleString("en-PK", { maximumFractionDigits: 0 });
}
/** Today's date in Karachi as YYYY-MM-DD */
export function todayLocal(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toLocaleDateString("en-CA", { timeZone: TZ });
}
/** Convert a datetime-local input value (Karachi time) to ISO */
export function karachiInputToISO(v: string) {
  if (!v) return null;
  return new Date(v + ":00+05:00").toISOString();
}
export function isoToKarachiInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 5 * 3600000);
  return d.toISOString().slice(0, 16);
}
export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const ROLE_LABEL = { user: "Player", sub_admin: "Sub-Admin", super_admin: "Super Admin" } as const;
