import Link from "next/link";
import { Star } from "lucide-react";
import type { BookingStatus } from "@/lib/types";

export function Stars({ value, count, size = 14 }: { value: number | string | null; count?: number | null; size?: number }) {
  const v = Number(value ?? 0);
  return (
    <span className="inline-flex items-center gap-1 text-sm" aria-label={`${v.toFixed(1)} out of 5 stars, ${count ?? 0} reviews`}>
      <Star size={size} className={v > 0 ? "fill-amber-400 text-amber-400" : "text-slate-300"} aria-hidden />
      <span className="font-semibold">{v > 0 ? v.toFixed(1) : "New"}</span>
      {count !== undefined && <span className="text-slate-500">· {count ?? 0} review{count === 1 ? "" : "s"}</span>}
    </span>
  );
}

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  confirmed: "bg-brand-100 text-brand-700",
  completed: "bg-sky-100 text-sky-800",
  rejected: "bg-red-100 text-red-700",
  cancelled: "bg-slate-200 text-slate-700",
  expired: "bg-slate-200 text-slate-600",
  published: "bg-brand-100 text-brand-700",
  draft: "bg-slate-200 text-slate-700",
  suspended: "bg-red-100 text-red-700",
  active: "bg-brand-100 text-brand-700",
  closed: "bg-slate-200 text-slate-700",
  scheduled: "bg-brand-100 text-brand-700",
  visible: "bg-brand-100 text-brand-700",
  hidden: "bg-amber-100 text-amber-800",
  removed: "bg-red-100 text-red-700",
  open: "bg-amber-100 text-amber-800",
  reviewing: "bg-sky-100 text-sky-800",
  actioned: "bg-brand-100 text-brand-700",
  dismissed: "bg-slate-200 text-slate-600",
  accepted: "bg-brand-100 text-brand-700",
  declined: "bg-slate-200 text-slate-600",
};

export function StatusBadge({ status }: { status: BookingStatus | string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLE[status] ?? "bg-slate-100 text-slate-700"}`}>
      {status}
    </span>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="h1">{title}</h1>
        {subtitle && <p className="mt-1 text-slate-600">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Empty({ title, text, href, cta }: { title: string; text?: string; href?: string; cta?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <p className="font-semibold">{title}</p>
      {text && <p className="mt-1 text-sm text-slate-500">{text}</p>}
      {href && cta && <Link href={href} className="btn-primary mt-4">{cta}</Link>}
    </div>
  );
}

export function Notice({ kind = "info", children }: { kind?: "info" | "error" | "success"; children: React.ReactNode }) {
  const s = { info: "bg-sky-50 text-sky-800", error: "bg-red-50 text-red-700", success: "bg-brand-50 text-brand-700" }[kind];
  return <div className={`rounded-lg px-4 py-3 text-sm ${s}`}>{children}</div>;
}

export function Avatar({ name, url, size = 40 }: { name: string; url?: string | null; size?: number }) {
  if (url)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />;
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <span className="inline-flex items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700" style={{ width: size, height: size, fontSize: size / 2.6 }}>
      {initials}
    </span>
  );
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="card">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
