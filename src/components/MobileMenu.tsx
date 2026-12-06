"use client";
import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";

export function MobileMenu({ links, signedIn }: { links: { href: string; label: string }[]; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="md:hidden">
      <button className="btn-ghost" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}>
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>
      {open && (
        <div className="absolute inset-x-0 top-16 border-b border-slate-200 bg-white shadow-lg">
          <div className="container-page flex flex-col py-2">
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 font-medium hover:bg-slate-50">
                {l.label}
              </Link>
            ))}
            {signedIn && (
              <form action="/auth/signout" method="post">
                <button className="w-full rounded-lg px-3 py-3 text-left font-medium text-red-600 hover:bg-slate-50">Log out</button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
