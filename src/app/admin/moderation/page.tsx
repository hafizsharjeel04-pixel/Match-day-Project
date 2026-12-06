import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { StatusBadge } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { moderateReview, resolveReport } from "../actions";

export const metadata = { title: "Moderation" };

function ModerateForm({ kind, id, status }: { kind: string; id: string; status: string }) {
  return (
    <ActionForm action={moderateReview} className="mt-2 flex flex-wrap gap-2">
      <input type="hidden" name="kind" value={kind} /><input type="hidden" name="review" value={id} />
      <select name="status" defaultValue={status} className="input w-32 py-1 text-xs" aria-label="Review status">
        <option value="visible">Visible</option><option value="hidden">Hidden (investigating)</option><option value="removed">Removed</option>
      </select>
      <input name="reason" required className="input w-56 py-1 text-xs" placeholder="Reason (required, logged)" aria-label="Reason" />
      <SubmitButton className="btn-secondary btn-sm" pendingText="…">Apply</SubmitButton>
    </ActionForm>
  );
}

export default async function Moderation({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "reports" } = await searchParams;
  const { supabase } = await requireSuperAdmin();
  const [{ data: reports }, { data: vr }, { data: pr }] = await Promise.all([
    supabase.from("reports").select("*, reporter:profiles!reporter_id(display_name)").order("created_at", { ascending: false }).limit(100),
    supabase.from("venue_reviews").select("id, stars, comment, status, moderation_reason, created_at, reviewer:profiles!reviewer_id(display_name), branch:branches(id, name)").order("created_at", { ascending: false }).limit(100),
    supabase.from("player_reviews").select("id, stars, comment, status, moderation_reason, created_at, reviewer:profiles!reviewer_id(display_name), target:profiles!target_id(id, display_name)").order("created_at", { ascending: false }).limit(100),
  ]);
  const reviewById = new Map<string, { kind: string; status: string; text: string }>();
  (vr ?? []).forEach((r) => reviewById.set(r.id, { kind: "venue_review", status: r.status, text: `${r.stars}★ ${r.comment ?? ""}` }));
  (pr ?? []).forEach((r) => reviewById.set(r.id, { kind: "player_review", status: r.status, text: `${r.stars}★ ${r.comment ?? ""}` }));
  const link = (t: string, id: string) => t === "profile" ? `/players/${id}` : t === "branch" ? `/branches/${id}` : t === "squad" ? `/squads/${id}` : null;

  return (
    <div className="space-y-4">
      <h1 className="h1">Reports & reviews</h1>
      <div className="flex gap-1">
        {[["reports", "Reports"], ["venue", "Venue reviews"], ["player", "Player reviews"]].map(([k, l]) => (
          <Link key={k} href={`/admin/moderation?tab=${k}`} className={tab === k ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>{l}</Link>
        ))}
      </div>

      {tab === "reports" && (
        <ul className="space-y-3">
          {!reports?.length && <li className="muted">No reports.</li>}
          {(reports ?? []).map((r) => {
            const rev = reviewById.get(r.target_id);
            const href = link(r.target_type, r.target_id);
            return (
              <li key={r.id} className="card">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold capitalize">{r.reason} · {r.target_type.replace("_", " ")}</p>
                    <p className="text-xs text-slate-500">By {(r.reporter as unknown as { display_name: string })?.display_name} · {fmtDateTime(r.created_at)}</p>
                    {r.details && <p className="mt-1 text-sm">{r.details}</p>}
                    {rev && <p className="mt-2 rounded-lg bg-slate-50 p-2 text-sm">Reported content: “{rev.text}” <StatusBadge status={rev.status} /></p>}
                    {href && <Link href={href} className="text-sm text-brand-700 hover:underline">Open reported item →</Link>}
                    {r.resolution_note && <p className="mt-1 text-xs text-slate-500">Resolution: {r.resolution_note}</p>}
                  </div>
                  <StatusBadge status={r.status} />
                </div>
                {rev && <ModerateForm kind={rev.kind} id={r.target_id} status={rev.status} />}
                <ActionForm action={resolveReport} className="mt-2 flex flex-wrap gap-2">
                  <input type="hidden" name="report" value={r.id} />
                  <select name="status" defaultValue={r.status} className="input w-36 py-1 text-xs" aria-label="Report status">
                    <option value="open">Open</option><option value="reviewing">Reviewing</option><option value="actioned">Actioned</option><option value="dismissed">Dismissed</option>
                  </select>
                  <input name="note" defaultValue={r.resolution_note ?? ""} className="input w-56 py-1 text-xs" placeholder="Note" aria-label="Note" />
                  <SubmitButton className="btn-secondary btn-sm" pendingText="…">Update report</SubmitButton>
                </ActionForm>
              </li>
            );
          })}
        </ul>
      )}

      {tab === "venue" && (
        <ul className="space-y-3">
          {(vr ?? []).map((r) => (
            <li key={r.id} className="card">
              <div className="flex justify-between gap-2">
                <p className="text-sm"><span className="text-amber-500">{"★".repeat(r.stars)}</span> {(r.reviewer as unknown as { display_name: string })?.display_name} → <Link href={`/branches/${(r.branch as unknown as { id: string }).id}`} className="text-brand-700 hover:underline">{(r.branch as unknown as { name: string })?.name}</Link></p>
                <StatusBadge status={r.status} />
              </div>
              {r.comment && <p className="mt-1 text-sm">{r.comment}</p>}
              {r.moderation_reason && <p className="text-xs text-slate-500">Moderation: {r.moderation_reason}</p>}
              <ModerateForm kind="venue_review" id={r.id} status={r.status} />
            </li>
          ))}
        </ul>
      )}

      {tab === "player" && (
        <ul className="space-y-3">
          {(pr ?? []).map((r) => (
            <li key={r.id} className="card">
              <div className="flex justify-between gap-2">
                <p className="text-sm"><span className="text-amber-500">{"★".repeat(r.stars)}</span> {(r.reviewer as unknown as { display_name: string })?.display_name} → <Link href={`/players/${(r.target as unknown as { id: string }).id}`} className="text-brand-700 hover:underline">{(r.target as unknown as { display_name: string })?.display_name}</Link></p>
                <StatusBadge status={r.status} />
              </div>
              {r.comment && <p className="mt-1 text-sm">{r.comment}</p>}
              {r.moderation_reason && <p className="text-xs text-slate-500">Moderation: {r.moderation_reason}</p>}
              <ModerateForm kind="player_review" id={r.id} status={r.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
