import type { Metadata, Viewport } from "next";
import { Navbar } from "@/components/Navbar";
import { isConfigured } from "@/lib/supabase/env";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "MatchDay — Find a Turf. Build Your Squad. Play More.", template: "%s · MatchDay" },
  description: "Book sports venues in Karachi, build your squad, organise matches and track RSVPs.",
  applicationName: "MatchDay",
  appleWebApp: { capable: true, title: "MatchDay", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#039855",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        {isConfigured ? (
          <>
            <Navbar />
            <main className="flex-1">{children}</main>
          </>
        ) : (
          <main className="container-page py-20">
            <div className="card mx-auto max-w-xl">
              <h1 className="h2">MatchDay is not connected to Supabase yet</h1>
              <p className="mt-2 text-sm text-slate-600">
                Create a <code>.env.local</code> file with <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>, then restart <code>npm run dev</code>. See SETUP-GUIDE.md.
              </p>
            </div>
          </main>
        )}
        <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
          MatchDay · Karachi pilot · Ratings are player opinions, not verified skill scores.
        </footer>
      </body>
    </html>
  );
}
