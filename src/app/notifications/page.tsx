import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { Empty, PageHeader } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { markAllRead } from "@/app/actions/user";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(100);
  return (
    <div className="container-page max-w-3xl py-8">
      <PageHeader title="Notifications" action={
        <form action={markAllRead}><button className="btn-secondary btn-sm">Mark all as read</button></form>
      } />
      {!data?.length ? <Empty title="No notifications yet" /> : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {data.map((n) => (
            <li key={n.id} className={`p-4 ${n.read_at ? "" : "bg-brand-50/50"}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{!n.read_at && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-brand-600" aria-label="Unread" />}{n.title}</p>
                  {n.body && <p className="text-sm text-slate-600">{n.body}</p>}
                  {n.link && <Link href={n.link} className="text-sm font-semibold text-brand-700 hover:underline">Open →</Link>}
                </div>
                <span className="whitespace-nowrap text-xs text-slate-500">{fmtDateTime(n.created_at)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
