import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { StatusBadge } from "@/components/ui";
import { fmtDate, fmtPKR, fmtTimeRange } from "@/lib/format";
import { overrideCancel, overrideDecide } from "../actions";

export const metadata = { title: "All bookings" };

export default async function AdminBookings({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireSuperAdmin();
  await supabase.rpc("refresh_statuses");
  const page = Math.max(1, Number(sp.page) || 1), per = 30;
  let q = supabase.from("bookings")
    .select("id, starts_at, ends_at, status, price, status_reason, business:venue_businesses(name), branch:branches(name), court:courts(name), customer:profiles!user_id(display_name)", { count: "exact" })
    .order("starts_at", { ascending: false });
  if (sp.status) q = q.eq("status", sp.status);
  const { data, count } = await q.range((page - 1) * per, page * per - 1);
  const pages = Math.ceil((count ?? 0) / per);
  const statuses = ["", "pending", "confirmed", "completed", "rejected", "cancelled", "expired"];
  return (
    <div className="space-y-4">
      <h1 className="h1">All bookings</h1>
      <p className="muted">Overrides are recorded in the audit log.</p>
      <div className="flex flex-wrap gap-1">
        {statuses.map((s) => <Link key={s} href={s ? `/admin/bookings?status=${s}` : "/admin/bookings"} className={(sp.status ?? "") === s ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>{s || "All"}</Link>)}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="data-table">
          <thead><tr><th>When</th><th>Venue</th><th>Customer</th><th>Price</th><th>Status</th><th>Override</th></tr></thead>
          <tbody>
            {(data ?? []).map((b) => (
              <tr key={b.id}>
                <td className="whitespace-nowrap">{fmtDate(b.starts_at)}<br /><span className="text-xs text-slate-500">{fmtTimeRange(b.starts_at, b.ends_at)}</span></td>
                <td>{(b.business as unknown as { name: string })?.name}<br /><span className="text-xs text-slate-500">{(b.branch as unknown as { name: string })?.name} · {(b.court as unknown as { name: string })?.name}</span></td>
                <td>{(b.customer as unknown as { display_name: string })?.display_name}</td>
                <td>{fmtPKR(b.price)}</td>
                <td><StatusBadge status={b.status} />{b.status_reason && <p className="mt-1 max-w-48 text-xs text-slate-500">{b.status_reason}</p>}</td>
                <td>
                  {b.status === "pending" && (
                    <ActionForm action={overrideDecide} className="flex gap-1">
                      <input type="hidden" name="booking" value={b.id} />
                      <input name="reason" className="input w-32 py-1 text-xs" placeholder="Reason" aria-label="Reason" />
                      <button name="decision" value="confirm" className="btn-secondary btn-sm">Confirm</button>
                      <button name="decision" value="reject" className="btn-ghost btn-sm">Reject</button>
                    </ActionForm>
                  )}
                  {b.status === "confirmed" && new Date(b.starts_at) > new Date() && (
                    <ActionForm action={overrideCancel} className="flex gap-1" confirm="Cancel this booking as Super Admin?">
                      <input type="hidden" name="booking" value={b.id} />
                      <input name="reason" required className="input w-32 py-1 text-xs" placeholder="Reason" aria-label="Reason" />
                      <SubmitButton className="btn-ghost btn-sm text-red-600" pendingText="…">Cancel</SubmitButton>
                    </ActionForm>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex justify-center gap-2">
          {page > 1 && <Link className="btn-secondary btn-sm" href={`/admin/bookings?status=${sp.status ?? ""}&page=${page - 1}`}>← Previous</Link>}
          <span className="muted self-center">Page {page} of {pages}</span>
          {page < pages && <Link className="btn-secondary btn-sm" href={`/admin/bookings?status=${sp.status ?? ""}&page=${page + 1}`}>Next →</Link>}
        </div>
      )}
    </div>
  );
}
