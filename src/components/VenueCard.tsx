import Link from "next/link";
import { MapPin } from "lucide-react";
import { Stars } from "./ui";
import { fmtPKR } from "@/lib/format";
import type { BranchResult } from "@/lib/data";

export function VenueCard({ r }: { r: BranchResult }) {
  return (
    <Link href={r.branch_count > 1 ? `/venues/${r.business_id}?area=${r.area_id}` : `/branches/${r.branch_id}`} className="card group flex flex-col overflow-hidden p-0 transition hover:shadow-md">
      <div className="relative h-40 bg-gradient-to-br from-brand-500 to-brand-900">
        {r.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.photo} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full place-items-center text-4xl text-white/80">⚽</div>
        )}
        {r.branch_count > 1 && (
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold">{r.branch_count} branches</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div>
          <p className="font-semibold group-hover:text-brand-700">{r.business_name}</p>
          <p className="text-sm text-slate-600">{r.branch_name}</p>
        </div>
        <p className="flex items-center gap-1 text-sm text-slate-500"><MapPin size={14} aria-hidden /> {r.area_name}</p>
        <Stars value={r.avg_rating} count={r.review_count} />
        <div className="flex flex-wrap gap-1">
          {(r.activities ?? []).map((a) => <span key={a} className="chip">{a}</span>)}
        </div>
        <p className="mt-auto pt-2 text-sm">
          {r.min_price !== null ? <>From <span className="font-semibold">{fmtPKR(r.min_price)}</span> / slot</> : <span className="text-slate-500">Prices on request</span>}
        </p>
      </div>
    </Link>
  );
}
