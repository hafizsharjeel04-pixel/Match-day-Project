import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Audit log" };

export default async function Audit({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireSuperAdmin();
  const page = Math.max(1, Number(sp.page) || 1), per = 50;
  const { data, count } = await supabase.from("audit_logs").select("*, actor:profiles!actor_id(display_name)", { count: "exact" })
    .order("created_at", { ascending: false }).range((page - 1) * per, page * per - 1);
  const pages = Math.ceil((count ?? 0) / per);
  return (
    <div className="space-y-4">
      <h1 className="h1">Audit log</h1>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="data-table">
          <thead><tr><th>Time</th><th>Who</th><th>Action</th><th>Item</th><th>Details</th></tr></thead>
          <tbody>
            {(data ?? []).map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap text-xs">{fmtDateTime(l.created_at)}</td>
                <td>{(l.actor as unknown as { display_name: string } | null)?.display_name ?? "System"}</td>
                <td><code className="text-xs">{l.action}</code></td>
                <td className="text-xs">{l.entity_type} <span className="text-slate-400">{String(l.entity_id ?? "").slice(0, 8)}</span></td>
                <td className="max-w-xs break-words text-xs text-slate-600">{JSON.stringify(l.details)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex justify-center gap-2">
          {page > 1 && <Link className="btn-secondary btn-sm" href={`/admin/audit?page=${page - 1}`}>← Newer</Link>}
          <span className="muted self-center">Page {page} of {pages}</span>
          {page < pages && <Link className="btn-secondary btn-sm" href={`/admin/audit?page=${page + 1}`}>Older →</Link>}
        </div>
      )}
    </div>
  );
}
