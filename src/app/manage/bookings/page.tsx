import Link from "next/link";
import { requireBusiness } from "@/lib/manage";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { Empty, StatusBadge } from "@/components/ui";
import { fmtDate, fmtDateTime, fmtPKR, fmtTimeRange } from "@/lib/format";
import { decideBooking, venueCancelBooking } from "../actions";

export const metadata = { title: "Booking requests" };

const TABS = [["pending", "Pending"], ["upcoming", "Confirmed upcoming"], ["history", "History"]] as const;

export default async function ManageBookings({ searchParams }: { searchParams: Promise<{ tab?: string; branch?: string; page?: string }> }) {
  const sp = await searchParams;
  const tab = sp.tab ?? "pending";
  const { supabase, current } = await requireBusiness();
  await supabase.rpc("refresh_statuses");
  const { data: branches } = await supabase.from("branches").select("id, name").eq("business_id", current.id).order("name");
  const page = Math.max(1, Number(sp.page) || 1), per = 25;
  const now = new Date().toISOString();
  let q = supabase.from("bookings")
    .select("id, starts_at, ends_at, status, price, status_reason, hold_expires_at, created_at, branch:branches(name), court:courts(name), activity:activities(name), customer:profiles!user_id(display_name)", { count: "exact" })
    .eq("business_id", current.id);
  if (sp.branch) q = q.eq("branch_id", sp.branch);
  if (tab === "pending") q = q.eq("status", "pending").order("starts_at");
  else if (tab === "upcoming") q = q.eq("status", "confirmed").gte("starts_at", now).order("starts_at");
  else q = q.or(`status.in.(completed,rejected,cancelled,expired),and(status.eq.confirmed,starts_at.lt.${now})`).order("starts_at", { ascending: false });
  const { data, count } = await q.range((page - 1) * per, page * per - 1);
  const pages = Math.ceil((count ?? 0) / per);
  const qs = (o: Record<string, string | undefined>) => "?" + new URLSearchParams(Object.entries({ tab, branch: sp.branch, ...o }).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <div className="space-y-4">
      <h1 className="h1">Booking requests</h1>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1">{TABS.map(([k, l]) => <Link key={k} href={qs({ tab: k, page: undefined })} className={tab === k ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>{l}</Link>)}</div>
        <div className="flex flex-wrap gap-1">
          <Link href={qs({ branch: undefined, page: undefined })} className={!sp.branch ? "btn-primary btn-sm" : "btn-ghost btn-sm"}>All branches</Link>
          {(branches ?? []).map((b) => <Link key={b.id} href={qs({ branch: b.id, page: undefined })} className={sp.branch === b.id ? "btn-primary btn-sm" : "btn-ghost btn-sm"}>{b.name}</Link>)}
        </div>
      </div>
      {!data?.length ? <Empty title="Nothing here" text={tab === "pending" ? "New requests will appear here." : undefined} /> : (
        <ul className="space-y-3">
          {data.map((b) => (
            <li key={b.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{fmtDate(b.starts_at)} · {fmtTimeRange(b.starts_at, b.ends_at)}</p>
                  <p className="text-sm text-slate-600">
                    {(b.branch as unknown as { name: string })?.name} · {(b.court as unknown as { name: string })?.name} · {(b.activity as unknown as { name: string })?.name} · {fmtPKR(b.price)}
                  </p>
                  <p className="text-sm">Customer: <span className="font-medium">{(b.customer as unknown as { display_name: string })?.display_name}</span></p>
                  {b.status === "pending" && b.hold_expires_at && <p className="text-xs text-amber-700">Hold expires {fmtDateTime(b.hold_expires_at)} — decide before then</p>}
                  {b.status_reason && <p className="text-xs text-slate-500">Note: {b.status_reason}</p>}
                </div>
                <StatusBadge status={b.status} />
              </div>
              {b.status === "pending" && (
                <div className="mt-3 flex flex-wrap items-start gap-2">
                  <ActionForm action={decideBooking}>
                    <input type="hidden" name="booking" value={b.id} /><input type="hidden" name="decision" value="confirm" />
                    <SubmitButton className="btn-primary btn-sm" pendingText="…">Confirm</SubmitButton>
                  </ActionForm>
                  <ActionForm action={decideBooking} className="flex flex-wrap gap-2">
                    <input type="hidden" name="booking" value={b.id} /><input type="hidden" name="decision" value="reject" />
                    <input name="reason" required maxLength={300} className="input w-56 py-1.5 text-xs" placeholder="Reason for rejecting" aria-label="Reason for rejecting" />
                    <SubmitButton className="btn-secondary btn-sm" pendingText="…">Reject</SubmitButton>
                  </ActionForm>
                </div>
              )}
              {b.status === "confirmed" && new Date(b.starts_at) > new Date() && (
                <ActionForm action={venueCancelBooking} className="mt-3 flex flex-wrap gap-2" confirm="Cancel this confirmed booking? The customer will be notified.">
                  <input type="hidden" name="booking" value={b.id} />
                  <input name="reason" required maxLength={300} className="input w-64 py-1.5 text-xs" placeholder="Reason (shown to customer)" aria-label="Cancellation reason" />
                  <SubmitButton className="btn-ghost btn-sm text-red-600" pendingText="…">Cancel booking</SubmitButton>
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <div className="flex justify-center gap-2">
          {page > 1 && <Link className="btn-secondary btn-sm" href={qs({ page: String(page - 1) })}>← Previous</Link>}
          <span className="muted self-center">Page {page} of {pages}</span>
          {page < pages && <Link className="btn-secondary btn-sm" href={qs({ page: String(page + 1) })}>Next →</Link>}
        </div>
      )}
    </div>
  );
}
