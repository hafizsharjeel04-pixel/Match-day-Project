import { requireBusiness } from "@/lib/manage";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { Empty, StatusBadge } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { respondToReview } from "@/app/branches/[id]/actions";

export const metadata = { title: "Venue reviews" };

export default async function ManageReviews() {
  const { supabase, current } = await requireBusiness();
  const { data } = await supabase.from("venue_reviews")
    .select("id, stars, comment, owner_response, status, created_at, branch:branches(name), reviewer:profiles!reviewer_id(display_name)")
    .eq("business_id", current.id).order("created_at", { ascending: false }).limit(100);
  return (
    <div className="space-y-4">
      <h1 className="h1">Reviews</h1>
      {!data?.length ? <Empty title="No reviews yet" text="Customers can review after a completed booking." /> : (
        <ul className="space-y-3">
          {data.map((r) => (
            <li key={r.id} className="card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p><span className="text-amber-500">{"★".repeat(r.stars)}</span><span className="text-slate-300">{"★".repeat(5 - r.stars)}</span>
                  <span className="ml-2 text-sm font-medium">{(r.reviewer as unknown as { display_name: string })?.display_name}</span>
                  <span className="ml-2 text-xs text-slate-500">{(r.branch as unknown as { name: string })?.name} · {fmtDate(r.created_at)}</span></p>
                {r.status !== "visible" && <StatusBadge status={r.status} />}
              </div>
              {r.comment && <p className="mt-2 text-sm">{r.comment}</p>}
              <ActionForm action={respondToReview} className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input type="hidden" name="review" value={r.id} />
                <input name="response" defaultValue={r.owner_response ?? ""} maxLength={1000} className="input" placeholder="Public response (optional)" aria-label="Your response" />
                <SubmitButton className="btn-secondary btn-sm whitespace-nowrap">{r.owner_response ? "Update response" : "Respond"}</SubmitButton>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
