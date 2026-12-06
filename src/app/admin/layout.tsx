import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireSuperAdmin();
  const nav = [
    ["/admin", "Overview"], ["/admin/users", "Users & roles"], ["/admin/businesses", "Venues"], ["/admin/bookings", "All bookings"],
    ["/admin/moderation", "Reports & reviews"], ["/admin/catalog", "Activities & areas"], ["/admin/audit", "Audit log"], ["/admin/settings", "Settings"],
  ];
  return (
    <div className="container-page py-6">
      <div className="mb-6 rounded-2xl bg-gradient-to-r from-ink to-brand-900 px-5 py-4 text-white">
        <p className="text-xs uppercase tracking-wider text-brand-100">Super Admin</p>
        <p className="text-lg font-semibold">MatchDay platform control</p>
      </div>
      <div className="grid gap-6 md:grid-cols-[200px_1fr]">
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto md:flex-col">
          {nav.map(([h, l]) => <Link key={h} href={h} className="btn-ghost justify-start whitespace-nowrap">{l}</Link>)}
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
