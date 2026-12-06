# MatchDay

**Find a Turf. Build Your Squad. Play More.**

MatchDay is a multi-vendor sports venue booking and player management platform for Karachi, built from SRS v1.1.

> First-time setup? Read **SETUP-GUIDE.md**. It walks through every step in simple Roman Urdu.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4 |
| Backend | Next.js Server Actions + Route Handlers |
| Database | PostgreSQL on Supabase (tables, constraints, RLS, SQL functions) |
| Auth | Supabase Auth (email + password, reset links) |
| Files | Supabase Storage (`media` bucket) |
| Hosting | Vercel |

## Features (mapped to the SRS)

- **Roles:** Super Admin, Sub-Admin (venue operator), Captain (owner of a squad) and Player. Roles are checked in the database through Row Level Security and `SECURITY DEFINER` functions, not only in the UI (SRS 3.5).
- **Multi-branch venues (SRS 14):** a business has branches, a branch has courts, and each court has activities, a weekly schedule, prices and closures.
- **Search (4.5):** filter by area, activity, price and rating. Results sort by rating, with review count as the tie-breaker.
- **Booking (4.6, 5.2):** pick an activity, then a court, a date and a slot. Free, held, booked, closed and past slots each carry a text label. The server re-checks the slot, and a PostgreSQL **exclusion constraint** makes double-booking a court impossible (AT-07). Pending requests hold the slot for a configurable time (default 15 minutes). Each booking stores a price snapshot.
- **Booking statuses:** Pending → Confirmed / Rejected / Expired → Completed / Cancelled. Completed and expired statuses are applied automatically.
- **Squads (4.7):** invite links can expire, have a use limit and be revoked. The captain can remove members and transfer captaincy.
- **Matches and RSVP (4.8):** a match is linked to a confirmed booking. Each player has one RSVP per match (In, Out or Maybe), with an optional deadline.
- **Player discovery (4.9):** opt-in profiles that can be filtered and sorted by rating. Captains can invite a player to a squad or a match.
- **Ratings (4.10):** a venue review requires a completed booking, and a player rating requires a shared completed match with both players "In". Duplicate reviews and self-rating are blocked. Users can report reviews, and moderation actions are logged.
- **Sub-Admin dashboard (8.3):** overview with per-branch or all-branch stats, booking requests (confirm, reject or cancel with a reason), branch, court and schedule setup, closures, and replies to reviews.
- **Super Admin dashboard (8.2):** platform statistics, users and roles, venue approval and suspension, Sub-Admin assignment, the activity and area catalogue, all bookings with logged overrides, moderation, the audit log and platform settings.
- **In-app notifications** for booking decisions, invitations, new matches and squad events.

## Project structure

```
src/
  app/            pages (one folder per URL), server actions
    admin/        Super Admin dashboard
    manage/       Sub-Admin (venue) dashboard
    actions/      shared user server actions
  components/     reusable UI
  lib/            Supabase clients, auth helpers, formatting
  proxy.ts        session refresh + protects private pages
supabase/
  SETUP_ALL.sql   ← run this once in Supabase SQL Editor
  MAKE_SUPER_ADMIN.sql
  DEMO_DATA.sql   (optional sample venue)
  migrations/     the same SQL split into parts
  test/           database acceptance tests (AT-01 … AT-23)
```

## Commands

```bash
npm install      # once
npm run dev      # local development → http://localhost:3000
npm run build    # production build check
npm run lint
```

## Environment variables

Copy `.env.example` to `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...   # the old "anon" key also works
NEXT_PUBLIC_SITE_URL=                      # optional, your live URL
```

No service-role key is used anywhere in the app.

## Optional: automatic status updates on a schedule

Statuses refresh whenever someone opens a booking page. You can also run the refresh every 5 minutes with Supabase's `pg_cron` extension. Enable it under Database → Extensions, then run:

```sql
select cron.schedule('matchday-refresh', '*/5 * * * *', $$select public.refresh_statuses()$$);
```

## Running the database tests locally

These tests need a local PostgreSQL 16 or newer:

```bash
createdb md
psql -d md -f supabase/test/00_supabase_stub.sql
for f in supabase/migrations/000{1,2,3,4}_*.sql; do psql -d md -f $f; done
psql -d md -f supabase/test/10_acceptance.sql
```

Every check should print `t` or `PASS (blocked)`.

## Decisions taken where the SRS left them open (13.2)

| Decision | Choice |
|---|---|
| Pending hold | 15 minutes, changeable by the Super Admin in Settings |
| Slot blocking | Both Pending (within the hold) and Confirmed bookings block the slot |
| Completion | A booking becomes Completed automatically after its end time |
| Venue rating | One overall 1–5 score per **branch**; the business total is labelled as combined |
| Player rating | One overall 1–5 score; only "In" players of a completed match can rate each other |
| Invite links | 7-day default expiry, optional use limit, can be revoked; no captain approval needed |
| Cancellation | Customer or venue can cancel before the start time, with a reason |
| Payments | Not in the MVP: customers pay at the venue |
| Sub-Admin onboarding | The user signs up, then the Super Admin assigns them to a venue business |
