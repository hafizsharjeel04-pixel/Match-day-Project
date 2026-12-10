import Link from "next/link";
import { Bell } from "lucide-react";
import { getSession } from "@/lib/auth";
import { MobileMenu } from "./MobileMenu";
import { InstallApp } from "./InstallApp";

export async function Navbar() {
  const { supabase, profile } = await getSession();
  let unread = 0;
  if (profile) {
    const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
    unread = count ?? 0;
  }
  const links: { href: string; label: string }[] = [{ href: "/search", label: "Find a venue" }];
  if (profile) {
    links.push({ href: "/dashboard", label: "Dashboard" }, { href: "/squads", label: "Squads" }, { href: "/players", label: "Players" });
    if (profile.global_role === "sub_admin" || profile.global_role === "super_admin") links.push({ href: "/manage", label: "My Venue" });
    if (profile.global_role === "super_admin") links.push({ href: "/admin", label: "Admin" });
  }
  links.push({ href: "/help", label: "Help" });

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <nav className="container-page flex h-16 items-center justify-between gap-4" aria-label="Main">
        <Link href="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-white">M</span>
          Match<span className="text-brand-600">Day</span>
        </Link>
        <div className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="btn-ghost">{l.label}</Link>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <InstallApp />
          {profile ? (
            <>
              <Link href="/notifications" className="btn-ghost relative" aria-label={`Notifications (${unread} unread)`}>
                <Bell size={18} />
                {unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>
                )}
              </Link>
              <Link href="/profile" className="btn-ghost hidden sm:inline-flex">{profile.display_name}</Link>
              <form action="/auth/signout" method="post" className="hidden sm:block">
                <button className="btn-secondary btn-sm">Log out</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="btn-ghost">Log in</Link>
              <Link href="/signup" className="btn-primary">Sign up</Link>
            </>
          )}
          <MobileMenu links={profile ? [...links, { href: "/profile", label: "My profile" }] : links} signedIn={!!profile} />
        </div>
      </nav>
    </header>
  );
}
