import Link from "next/link";
import { getManageContext } from "@/lib/manage";
import { switchBusiness } from "./actions";

export default async function ManageLayout({ children }: { children: React.ReactNode }) {
  const { businesses, current } = await getManageContext();
  const nav = [
    ["/manage", "Overview"], ["/manage/bookings", "Booking requests"], ["/manage/branches", "Branches & courts"],
    ["/manage/business", "Business profile"], ["/manage/reviews", "Reviews"],
  ];
  return (
    <div className="container-page py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ink px-5 py-4 text-white">
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-400">Venue dashboard (Sub-Admin)</p>
          <p className="text-lg font-semibold">{current?.name ?? "No venue assigned"}</p>
        </div>
        {businesses.length > 1 && (
          <form action={switchBusiness} className="flex gap-2">
            <label htmlFor="business" className="sr-only">Switch business</label>
            <select id="business" name="business" defaultValue={current?.id} className="input text-ink">
              {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <button className="btn-secondary">Switch</button>
          </form>
        )}
      </div>
      {current ? (
        <div className="grid gap-6 md:grid-cols-[200px_1fr]">
          <nav aria-label="Venue dashboard" className="flex gap-1 overflow-x-auto md:flex-col">
            {nav.map(([href, label]) => <Link key={href} href={href} className="btn-ghost justify-start whitespace-nowrap">{label}</Link>)}
          </nav>
          <div className="min-w-0">{children}</div>
        </div>
      ) : (
        <div className="card text-center">
          <p className="font-semibold">You have not been assigned a venue yet.</p>
          <p className="muted mt-1">The MatchDay Super Admin creates your business and assigns it to your account.</p>
        </div>
      )}
    </div>
  );
}
