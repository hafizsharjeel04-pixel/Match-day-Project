import Link from "next/link";
import { StatusBadge } from "./ui";
import { fmtDate, fmtPKR, fmtTimeRange } from "@/lib/format";

export type BookingListItem = {
  id: string; starts_at: string; ends_at: string; price: number; status: string;
  branch: { name: string; business: { name: string } | null } | null;
  court: { name: string } | null; activity: { name: string; icon: string | null } | null;
};

export const BOOKING_SELECT =
  "id, starts_at, ends_at, price, status, branch:branches(name, business:venue_businesses(name)), court:courts(name), activity:activities(name, icon)";

export function BookingRow({ b }: { b: BookingListItem }) {
  return (
    <Link href={`/bookings/${b.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 hover:border-brand-500">
      <div>
        <p className="font-semibold">{b.activity?.icon} {b.activity?.name} · {b.branch?.business?.name} — {b.branch?.name}</p>
        <p className="text-sm text-slate-600">{fmtDate(b.starts_at)} · {fmtTimeRange(b.starts_at, b.ends_at)} · {b.court?.name}</p>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium">{fmtPKR(b.price)}</span>
        <StatusBadge status={b.status} />
      </div>
    </Link>
  );
}
