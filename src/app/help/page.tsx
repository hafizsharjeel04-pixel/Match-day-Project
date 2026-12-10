import Link from "next/link";
import { BookOpen, ShieldCheck, Store } from "lucide-react";
import { getSession } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { InstallApp } from "@/components/InstallApp";
import { PLAYER_MANUAL, SUPER_ADMIN_MANUAL, VENUE_MANUAL, type Section } from "./manuals";

export const metadata = { title: "User manual" };

function Manual({ sections }: { sections: Section[] }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      <nav aria-label="Manual contents" className="lg:sticky lg:top-20 lg:self-start">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Contents</p>
        <ol className="space-y-1 text-sm">
          {sections.map((s, i) => (
            <li key={s.id}><a href={`#${s.id}`} className="block rounded-lg px-2 py-1 text-slate-700 hover:bg-slate-100">{i + 1}. {s.title}</a></li>
          ))}
        </ol>
      </nav>
      <div className="space-y-4">
        {sections.map((s, i) => (
          <section key={s.id} id={s.id} className="card scroll-mt-20">
            <h2 className="h2">{i + 1}. {s.title}</h2>
            {s.intro && <p className="muted mt-1">{s.intro}</p>}
            <ol className="mt-3 space-y-2">
              {s.steps.map((step, j) => (
                <li key={j} className="flex gap-3 text-sm">
                  <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">{j + 1}</span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
            {s.tip && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">💡 {s.tip}</p>}
            {s.link && <Link href={s.link.href} className="btn-secondary btn-sm mt-3">Open {s.link.label} →</Link>}
          </section>
        ))}
      </div>
    </div>
  );
}

// Players see only the player manual. Sub-Admins also see the venue manual;
// the Super Admin sees all three.
export default async function HelpPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const { profile } = await getSession();
  const role = profile?.global_role ?? "user";
  const tabs = [{ key: "player", label: "Player manual", icon: BookOpen }];
  if (role === "sub_admin" || role === "super_admin") tabs.push({ key: "venue", label: "Venue admin manual", icon: Store });
  if (role === "super_admin") tabs.push({ key: "admin", label: "Super Admin manual", icon: ShieldCheck });
  const active = tabs.find((t) => t.key === tab)?.key ?? (role === "user" ? "player" : role === "sub_admin" ? "venue" : "admin");
  const sections = active === "venue" ? VENUE_MANUAL : active === "admin" ? SUPER_ADMIN_MANUAL : PLAYER_MANUAL;

  return (
    <div className="container-page py-8">
      <PageHeader title="User manual" subtitle="Step-by-step help for using MatchDay." />
      {tabs.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2" role="tablist">
          {tabs.map(({ key, label, icon: Icon }) => (
            <Link key={key} href={`/help?tab=${key}`} role="tab" aria-selected={active === key}
              className={active === key ? "btn-primary" : "btn-secondary"}>
              <Icon size={16} aria-hidden /> {label}
            </Link>
          ))}
        </div>
      )}
      <Manual sections={sections} />
      <section className="card mt-6">
        <h2 className="h2">📱 Install MatchDay on your phone or computer</h2>
        <p className="muted mt-1 mb-3">Use MatchDay like an app, with its own icon and full screen.</p>
        <InstallApp variant="card" />
      </section>
    </div>
  );
}
