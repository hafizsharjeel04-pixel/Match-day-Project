"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { fmtDate, fmtPKR, fmtTime, todayLocal } from "@/lib/format";
import type { SlotStatus } from "@/lib/types";
import { createBooking } from "./actions";

type Court = { id: string; name: string; format: string | null; is_indoor: boolean; activityIds: string[] };
type Act = { id: string; name: string; icon: string | null };
type Slot = { starts_at: string; ends_at: string; price: number; status: SlotStatus };

const LABEL: Record<SlotStatus, string> = { free: "Available", held: "On hold", booked: "Booked", closed: "Closed", past: "Past" };

export function BookingWidget({ courts, activities, signedIn, branchId }: { courts: Court[]; activities: Act[]; signedIn: boolean; branchId: string }) {
  const [activity, setActivity] = useState(activities.length === 1 ? activities[0].id : "");
  const matching = useMemo(() => courts.filter((c) => c.activityIds.includes(activity)), [courts, activity]);
  const [court, setCourt] = useState("");
  const [date, setDate] = useState(todayLocal());
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [picked, setPicked] = useState<Slot | null>(null);

  const courtId = matching.some((c) => c.id === court) ? court : matching.length === 1 ? matching[0].id : "";

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setPicked(null);
      if (!courtId || !date) { setSlots(null); return; }
      setLoading(true);
      setErr(null);
      const res = await fetch(`/api/slots?court=${courtId}&date=${date}`, { cache: "no-store" });
      const json = await res.json();
      if (cancelled) return;
      if (!res.ok) setErr(json.error ?? "Could not load slots");
      setSlots(json.slots ?? []);
      setLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, [courtId, date]);

  return (
    <div className="space-y-5">
      <div>
        <p className="label">1. Which activity do you want to book?</p>
        <div className="flex flex-wrap gap-2">
          {activities.map((a) => (
            <button key={a.id} type="button" onClick={() => { setActivity(a.id); setCourt(""); }}
              aria-pressed={activity === a.id}
              className={activity === a.id ? "btn-primary" : "btn-secondary"}>
              {a.icon} {a.name}
            </button>
          ))}
        </div>
      </div>

      {activity && (
        <div>
          <p className="label">2. Choose a court</p>
          {matching.length === 0 ? <p className="muted">No active courts for this activity.</p> : (
            <div className="flex flex-wrap gap-2">
              {matching.map((c) => (
                <button key={c.id} type="button" onClick={() => setCourt(c.id)} aria-pressed={courtId === c.id}
                  className={courtId === c.id ? "btn-primary" : "btn-secondary"}>
                  {c.name}{c.format ? ` · ${c.format}` : ""}{c.is_indoor ? " · Indoor" : ""}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {courtId && (
        <div>
          <label htmlFor="date" className="label">3. Pick a date</label>
          <input id="date" type="date" className="input max-w-xs" value={date} min={todayLocal()} max={todayLocal(60)}
            onChange={(e) => setDate(e.target.value)} />
        </div>
      )}

      {courtId && (
        <div>
          <p className="label">4. Select a time slot</p>
          {loading && <p className="muted">Loading slots…</p>}
          {err && <p className="text-sm text-red-600">{err}</p>}
          {!loading && slots && slots.length === 0 && <p className="muted">This court is not open on {fmtDate(date + "T12:00:00+05:00")}.</p>}
          {!loading && slots && slots.length > 0 && (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {slots.map((s) => {
                  const free = s.status === "free";
                  const selected = picked?.starts_at === s.starts_at;
                  return (
                    <button key={s.starts_at} type="button" disabled={!free} onClick={() => setPicked(s)} aria-pressed={selected}
                      className={`rounded-lg border px-2 py-2 text-left text-sm transition ${
                        selected ? "border-brand-600 bg-brand-600 text-white" :
                        free ? "border-brand-200 bg-brand-50 hover:border-brand-500" :
                        "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through decoration-slate-300"}`}>
                      <span className="block font-semibold">{fmtTime(s.starts_at)} – {fmtTime(s.ends_at)}</span>
                      <span className={`block text-xs ${selected ? "text-white" : free ? "text-brand-700" : "text-slate-500 no-underline"}`}>
                        {LABEL[s.status]}{free ? ` · ${fmtPKR(s.price)}` : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-slate-500">Green = available. Grey = booked, on hold, closed or past (labelled on each slot).</p>
            </>
          )}
        </div>
      )}

      {picked && (
        <div className="rounded-xl border border-brand-200 bg-brand-50 p-4">
          <p className="font-semibold">Your request</p>
          <p className="text-sm">{fmtDate(picked.starts_at)}, {fmtTime(picked.starts_at)} – {fmtTime(picked.ends_at)} · {fmtPKR(picked.price)}</p>
          <p className="mt-1 text-xs text-slate-600">The venue will confirm or reject your request. Payment is made at the venue.</p>
          {signedIn ? (
            <ActionForm action={createBooking} className="mt-3">
              <input type="hidden" name="court" value={courtId} />
              <input type="hidden" name="activity" value={activity} />
              <input type="hidden" name="starts_at" value={picked.starts_at} />
              <SubmitButton pendingText="Sending request…">Request booking</SubmitButton>
            </ActionForm>
          ) : (
            <Link href={`/login?next=/branches/${branchId}`} className="btn-primary mt-3">Log in to book</Link>
          )}
        </div>
      )}
    </div>
  );
}
